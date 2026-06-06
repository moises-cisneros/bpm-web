import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, EventEmitter, Inject, Input, NgZone, Output, PLATFORM_ID, ViewChild, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import * as go from 'gojs';
import { initDiagram } from './gojs-config/diagram-factory';
import type { DiagramUpdatePayload, DiagramNode, DiagramEdge } from '../../../shared/models/realtime.models';
import type { Department } from '../../../shared/models/department.models';
import { DiagramCommandService } from '../../../core/api/diagram-command.service';
import { DiagramSyncService } from '../../../core/stomp/diagram-sync.service';
import type { DiagramCommand } from '../../../shared/models/diagram-command.models';
import type { FormSchemaField, NodePropertyUpdate, PaletteDragPayload, SelectedNodeInfo, UmlElementType } from '../../../shared/models/designer.models';

@Component({
  standalone: true,
  selector: 'app-canvas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      #diagramHost
      class="diagram-host"
      aria-label="Diagrama BPM"
      (dragover)="onDragOver($event)"
      (drop)="onDrop($event)"
    ></div>
  `,
  styles: [
    `
      :host { display:block; height: 100%; min-height: 0; min-width: 0; background: var(--surface); }
      .diagram-host { width: 100%; height: 100%; min-height: 0; }
    `,
  ],
})
export class CanvasComponent implements AfterViewInit {
  private static readonly POOL_MASTER_ID = 'PoolMaster';

  @ViewChild('diagramHost', { static: true }) private readonly hostRef!: ElementRef<HTMLDivElement>;

  private readonly zone = inject(NgZone);
  private readonly isBrowser: boolean;
  private readonly commandService = inject(DiagramCommandService);
  private readonly sync = inject(DiagramSyncService);
  private diagram: go.Diagram | null = null;
  private isApplyingRemoteChange = false;
  private isReadOnly = false;
  private nextLocalChangeShouldApply = false;
  private viewInitialized = false;
  private diagramInitialized = false;
  private canBoot = false;
  private pendingExternalPayload: DiagramUpdatePayload | null = null;
  private departmentsById: Record<string, string> = {};

  @Input() set readOnly(value: boolean) {
    this.isReadOnly = value;
    if (this.diagram) {
      this.diagram.isReadOnly = value;
    }
  }

  @Input() set bootReady(value: boolean) {
    this.canBoot = value;
    this.tryInitDiagram();
  }

  @Input() set departments(value: Department[]) {
    this.departmentsById = value.reduce<Record<string, string>>((acc, department) => {
      if (department.id && department.name) {
        acc[department.id] = department.name;
      }
      return acc;
    }, {});
    this.updateDepartmentCatalog();
  }

  @Output() readonly localChange = new EventEmitter<DiagramUpdatePayload>();
  @Output() readonly selectedNodeChange = new EventEmitter<SelectedNodeInfo | null>();

  constructor(@Inject(PLATFORM_ID) private platformId: Object) {
    this.isBrowser = isPlatformBrowser(this.platformId);
  }

  ngAfterViewInit(): void {
    this.viewInitialized = true;
    this.tryInitDiagram();
  }

  private tryInitDiagram(): void {
    if (!this.isBrowser || !this.viewInitialized || !this.canBoot || this.diagramInitialized) {
      return;
    }

    this.diagram = initDiagram(this.zone, this.hostRef.nativeElement);
    this.diagramInitialized = true;
    this.diagram.isReadOnly = this.isReadOnly;
    this.updateDepartmentCatalog();

    this.zone.runOutsideAngular(() => {
      this.diagram?.addModelChangedListener((event) => {
        if (this.sync.isInitializing || !event.isTransactionFinished || this.isApplyingRemoteChange) {
          return;
        }

        const snapshot = this.getSnapshot();
        if (!snapshot) {
          return;
        }

        snapshot.applyChanges = this.nextLocalChangeShouldApply;
        this.nextLocalChangeShouldApply = false;

        this.zone.run(() => {
          this.localChange.emit(snapshot);
        });
      });

      this.diagram?.addDiagramListener('ChangedSelection', () => {
        const nodeInfo = this.getSelectedNodeInfo();
        this.zone.run(() => {
          this.selectedNodeChange.emit(nodeInfo);
        });
      });

      // Listener dedicado para borrado con teclado (Delete / Suprimir).
      // GoJS emite 'SelectionDeleted' DESPUÉS de que la transacción de borrado se confirma.
      // Forzamos applyChanges=true para que el backend persista la eliminación inmediatamente,
      // sin esperar la siguiente acción manual del usuario.
      this.diagram?.addDiagramListener('SelectionDeleted', () => {
        if (this.sync.isInitializing || this.isApplyingRemoteChange) {
          return;
        }

        const snapshot = this.getSnapshot();
        if (!snapshot) {
          return;
        }

        snapshot.applyChanges = true;
        this.zone.run(() => {
          this.localChange.emit(snapshot);
        });
      });
    });

    if (this.pendingExternalPayload) {
      const pending = this.pendingExternalPayload;
      this.pendingExternalPayload = null;
      this.applyExternalChanges(pending);
    }
  }

  private updateDepartmentCatalog(): void {
    if (!this.diagram) {
      return;
    }
    this.zone.runOutsideAngular(() => {
      const model = this.diagram?.model as go.GraphLinksModel;
      if (!model) {
        return;
      }
      this.diagram?.model.commit((m) => {
        const modelData = (m.modelData ?? {}) as Record<string, unknown>;
        if (!m.modelData) {
          m.modelData = modelData;
        }
        m.set(modelData, 'departmentCatalog', this.departmentsById);
      }, 'update-labels');
      this.diagram?.updateAllTargetBindings();
    });
  }

  applyExternalChanges(payload: DiagramUpdatePayload): void {
    if (!this.diagram) {
      this.pendingExternalPayload = payload;
      return;
    }

    this.isApplyingRemoteChange = true;
    this.zone.runOutsideAngular(() => {
      const model = this.diagram?.model as go.GraphLinksModel;
      if (!model) {
        return;
      }

      model.startTransaction('remote-sync');
      model.nodeDataArray = this.ensurePoolMaster([
        ...payload.nodes.map((node) => this.toDiagramNode(node)),
      ]);
      model.linkDataArray = payload.edges.map((edge) => this.toDiagramEdge(edge)) as unknown as object[];
      model.commitTransaction('remote-sync');
    });
    this.isApplyingRemoteChange = false;
  }

  setReadOnly(value: boolean): void {
    this.readOnly = value;
  }

  requestApplyChangesOnNextLocalChange(): void {
    this.nextLocalChangeShouldApply = true;
  }

  /**
   * Fuerza la emisión del snapshot actual (con applyChanges=true) aunque
   * GoJS no dispare el ModelChangedListener por alguna razón (edge-case crítico UX).
   */
  publishCurrentSnapshot(): void {
    const snapshot = this.getSnapshot();
    if (!snapshot) {
      return;
    }

    snapshot.applyChanges = true;
    this.zone.run(() => {
      this.localChange.emit(snapshot);
    });
  }

  getCurrentSnapshot(): DiagramUpdatePayload | null {
    return this.getSnapshot();
  }

  /**
   * Elimina del modelo GoJS nodos inválidos antes de publicar:
   *   - Nodos sin id.
   *   - Nodos que tienen group=null y NO son Pool/Swimlane estructurales (nodos huérfanos).
   *
   * Garantiza que el JSON enviado al backend sea coherente con la jerarquía de swimlanes,
   * evitando errores de validación por artefactos de GoJS que nunca debieron persistirse.
   *
   * @returns true si se eliminó al menos un nodo inválido (el caller debe forzar un flush).
   */
  sanitizeDiagramBeforePublish(): boolean {
    if (!this.diagram) {
      return false;
    }

    const model = this.diagram.model as go.GraphLinksModel;
    const orphans: object[] = [];

    for (const nodeData of model.nodeDataArray) {
      const data = nodeData as Record<string, unknown>;
      const id = String(data['id'] ?? data['key'] ?? '').trim();

      if (!id) {
        orphans.push(nodeData as object);
        continue;
      }

      const category = typeof data['category'] === 'string' ? data['category'].toUpperCase() : '';
      const type     = typeof data['type'] === 'string' ? data['type'].toUpperCase() : '';
      const isStructural = ['POOL', 'LANE', 'SWIMLANE'].includes(category)
        || ['POOL', 'LANE', 'SWIMLANE'].includes(type)
        || id === 'PoolMaster';

      if (!isStructural) {
        const group    = data['group'];
        const parentId = data['parentId'];
        const hasGroup =
          (typeof group === 'string' && group.trim().length > 0) ||
          (typeof parentId === 'string' && parentId.trim().length > 0);

        if (!hasGroup) {
          orphans.push(nodeData as object);
        }
      }
    }

    if (orphans.length === 0) {
      return false;
    }

    this.zone.runOutsideAngular(() => {
      model.startTransaction('sanitize-orphan-nodes');
      for (const orphan of orphans) {
        model.removeNodeData(orphan);
      }
      model.commitTransaction('sanitize-orphan-nodes');
    });

    return true;
  }

  clearSelection(): void {
    if (!this.diagram) {
      return;
    }

    this.zone.runOutsideAngular(() => {
      this.diagram?.clearSelection();
    });
  }

  applyDiagramCommands(commands: DiagramCommand[]): void {
    if (!this.diagram || commands.length === 0) {
      return;
    }

    this.commandService.execute(this.diagram, commands);
  }

  updateNodeProperties(update: NodePropertyUpdate): void {
    if (!this.diagram) {
      return;
    }

    this.zone.runOutsideAngular(() => {
      const model = this.diagram?.model as go.GraphLinksModel;
      if (!model) {
        return;
      }

      const node = model.nodeDataArray.find((item) => this.getNodeId(item) === update.id);
      if (!node) {
        return;
      }

      const selectedPart = this.diagram?.selection.first();
      const selectedNodeData = selectedPart instanceof go.Node
        ? selectedPart.data as Record<string, unknown>
        : null;
      const selectedNodeId = selectedNodeData ? this.getNodeId(selectedNodeData as object) : null;
      const targetNode = selectedNodeId === update.id ? selectedNodeData ?? node : node;

      model.startTransaction('update-node-properties');
      if ('label' in update && typeof update.label === 'string') {
        model.setDataProperty(targetNode, 'label', update.label.trim());
      }
      if ('departmentId' in update) {
        model.setDataProperty(targetNode, 'departmentId', update.departmentId ?? null);
      }
      if ('actionType' in update) {
        const nextActionType = this.normalizeActionType(update.actionType);
        model.setDataProperty(targetNode, 'actionType', nextActionType);
        // Mark node as configured once admin changes action type.
        model.setDataProperty(targetNode, 'configStatus', nextActionType ? 'CUSTOM' : 'DEFAULT');
      }
      if ('conditions' in update) {
        model.setDataProperty(targetNode, 'conditions', Array.isArray(update.conditions) ? update.conditions : null);
      }
      if ('decisionType' in update) {
        model.setDataProperty(targetNode, 'decisionType', update.decisionType ?? null);
        // Mark node as configured once admin changes decision semantics.
        if (update.decisionType) {
          model.setDataProperty(targetNode, 'configStatus', 'CUSTOM');
        }
      }
      if ('loopCount' in update) {
        const loopCount = typeof update.loopCount === 'number' && Number.isFinite(update.loopCount)
          ? Math.max(1, Math.trunc(update.loopCount))
          : null;
        model.setDataProperty(targetNode, 'loopCount', loopCount);
        if (loopCount !== null) {
          model.setDataProperty(targetNode, 'configStatus', 'CUSTOM');
        }
      }
      if ('formSchema' in update) {
        const normalizedSchema = Array.isArray(update.formSchema)
          ? this.normalizeFormSchema(update.formSchema)
          : [];
        model.setDataProperty(targetNode, 'formSchema', normalizedSchema);
        if (normalizedSchema.length > 0) {
          model.setDataProperty(targetNode, 'configStatus', 'CUSTOM');
        }
      }
      model.commitTransaction('update-node-properties');
    });
  }

  onDragOver(event: DragEvent): void {
    if (this.isReadOnly) {
      return;
    }

    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'copy';
    }
  }

  onDrop(event: DragEvent): void {
    if (this.isReadOnly) {
      return;
    }

    event.preventDefault();
    if (!this.diagram || !event.dataTransfer) {
      return;
    }

    const rawPayload = event.dataTransfer.getData('application/x-bpm-palette');
    if (!rawPayload) {
      return;
    }

    let payload: PaletteDragPayload;
    try {
      payload = JSON.parse(rawPayload) as PaletteDragPayload;
    } catch {
      return;
    }

    const docPoint = this.toDocPoint(event);
    if (!docPoint) {
      return;
    }

    if (payload.kind === 'department' && payload.departmentId) {
      this.createSwimlane(payload.departmentId, docPoint);
      return;
    }

    if (payload.kind === 'uml' && payload.umlType) {
      this.createUmlNode(payload.umlType, docPoint);
    }
  }

  private toDocPoint(event: DragEvent): go.Point | null {
    if (!this.diagram) {
      return null;
    }

    const bounds = this.hostRef.nativeElement.getBoundingClientRect();
    const viewPoint = new go.Point(event.clientX - bounds.left, event.clientY - bounds.top);
    return this.diagram.transformViewToDoc(viewPoint);
  }

  private createSwimlane(departmentId: string, point: go.Point): void {
    if (!this.diagram) {
      return;
    }

    this.zone.runOutsideAngular(() => {
      const model = this.diagram?.model as go.GraphLinksModel;
      if (!model) {
        return;
      }

      const laneLabel = this.departmentsById[departmentId] ?? departmentId;
      model.startTransaction('add-swimlane');
      model.addNodeData({
        id: crypto.randomUUID(),
        key: crypto.randomUUID(),
        type: 'SWIMLANE',
        category: 'Lane',
        isGroup: true,
        group: CanvasComponent.POOL_MASTER_ID,
        expanded: true,
        label: laneLabel,
        description: null,
        departmentId,
        parentId: null,
        size: '280 120',
        width: 280,
        height: 120,
        formSchema: [],
        prerequisites: { mode: 'ALL', nodeIds: [] },
        actionType: null,
        conditions: null,
        loc: go.Point.stringify(point),
      });
      model.commitTransaction('add-swimlane');
    });
  }

  private createUmlNode(type: UmlElementType, point: go.Point): void {
    if (!this.diagram) {
      return;
    }

    const lane = this.findLaneAtPoint(point);
    if (!lane) {
      return;
    }

    const laneId = lane?.id ?? null;
    // Inherit departmentId from the swimlane for workflow routing.
    const departmentId = lane?.departmentId ?? null;

    this.zone.runOutsideAngular(() => {
      const model = this.diagram?.model as go.GraphLinksModel;
      if (!model) {
        return;
      }

      model.startTransaction('add-uml-node');
      model.addNodeData({
        id: crypto.randomUUID(),
        key: crypto.randomUUID(),
        type,
        category: type,
        label: this.defaultLabel(type),
        description: null,
        departmentId,
        parentId: laneId,
        group: laneId,
        size: type === 'FORK' || type === 'JOIN' ? '120 12' : '120 52',
        width: type === 'FORK' || type === 'JOIN' ? 120 : 120,
        height: type === 'FORK' || type === 'JOIN' ? 12 : 52,
        formSchema: [],
        prerequisites: { mode: 'ALL', nodeIds: [] },
        actionType: type === 'ACTION' ? 'FORM' : null,
        configStatus: type === 'ACTION' ? 'DEFAULT' : null,
        conditions: type === 'DECISION' ? ['SI', 'NO'] : null,
        decisionType: type === 'DECISION' ? 'CONDITIONAL' : null,
        loopCount: null,
        loc: go.Point.stringify(point),
      });
      model.commitTransaction('add-uml-node');
    });
  }

  private findLaneAtPoint(point: go.Point): { id: string; departmentId: string | null; label: string } | null {
    if (!this.diagram) {
      return null;
    }

    const part = this.diagram.findPartAt(point, true);
    if (!part) {
      return null;
    }

    const candidateNode = part instanceof go.Node ? part : null;
    const group = candidateNode instanceof go.Group ? candidateNode : candidateNode?.containingGroup;
    if (!group) {
      return null;
    }

    const groupData = group.data as Record<string, unknown>;
    const id = this.getNodeId(groupData as object);
    const departmentId = typeof groupData['departmentId'] === 'string' ? groupData['departmentId'] : null;
    const rawLabel = typeof groupData['label'] === 'string' ? groupData['label'] : '';
    const label = departmentId ? (this.departmentsById[departmentId] ?? rawLabel) : rawLabel;

    if (!id) {
      return null;
    }

    return { id, departmentId, label };
  }

  private defaultLabel(type: UmlElementType): string {
    if (type === 'START') return 'Inicio';
    if (type === 'END') return 'Fin';
    if (type === 'DECISION') return 'Decisión';
    if (type === 'FORK') return 'Fork';
    if (type === 'JOIN') return 'Join';
    return 'Nueva Acción';
  }

  private getSelectedNodeInfo(): SelectedNodeInfo | null {
    if (!this.diagram) {
      return null;
    }

    const node = this.diagram.selection.first();
    if (!(node instanceof go.Node)) {
      return null;
    }

    const data = node.data as Record<string, unknown>;
    const id = this.getNodeId(data as object);
    if (!id) {
      return null;
    }

    return {
      id,
      type: typeof data['type'] === 'string' ? data['type'] : 'UNKNOWN',
      category: typeof data['category'] === 'string' ? data['category'] : null,
      label: typeof data['label'] === 'string' ? data['label'] : '',
      departmentId: typeof data['departmentId'] === 'string' ? data['departmentId'] : null,
      parentId: typeof data['parentId'] === 'string' ? data['parentId'] : null,
      actionType: typeof data['actionType'] === 'string' ? data['actionType'] : null,
      conditions: Array.isArray(data['conditions'])
        ? data['conditions'].filter((entry): entry is string => typeof entry === 'string')
        : [],
      decisionType: data['decisionType'] === 'LOOP' ? 'LOOP' : (data['decisionType'] === 'CONDITIONAL' ? 'CONDITIONAL' : null),
      loopCount: typeof data['loopCount'] === 'number' && Number.isFinite(data['loopCount'])
        ? Math.max(1, Math.trunc(data['loopCount']))
        : null,
      formSchema: this.normalizeFormSchema(data['formSchema']),
    };
  }

  private getSnapshot(): DiagramUpdatePayload | null {
    if (!this.diagram) {
      return null;
    }

    const model = this.diagram.model as go.GraphLinksModel;
    const allNodesRaw = model.nodeDataArray as unknown as object[];

    const nodes = allNodesRaw
      .filter((node) => this.getNodeId(node) !== CanvasComponent.POOL_MASTER_ID)
      .map((node) => this.toBackendNode(node));

    for (const node of nodes) {
      if (node.type === 'ACTION' && !node.departmentId && node.parentId) {
        const parent = allNodesRaw.find(n => this.getNodeId(n as object) === node.parentId) as Record<string, unknown> | undefined;
        if (parent && typeof parent['departmentId'] === 'string' && parent['departmentId'].trim()) {
          node.departmentId = parent['departmentId'];
        }
      }
    }

    return {
      nodes,
      edges: (model.linkDataArray as unknown as object[])
        .map((edge) => this.toBackendEdge(edge)),
      applyChanges: false,
      isClearAll: false,
    };
  }

  private toDiagramEdge(edge: DiagramEdge): DiagramEdge {
    const normalizedLabel = this.normalizeEdgeLabel(edge.label ?? edge.text ?? edge.condition ?? null);
    const normalizedCondition = this.normalizeEdgeLabel(edge.condition ?? null);

    return {
      ...edge,
      label: normalizedLabel,
      text: normalizedLabel,
      condition: normalizedCondition,
    };
  }

  private toBackendEdge(edge: object): DiagramEdge {
    const value = edge as Record<string, unknown>;
    const normalizedLabel = this.normalizeEdgeLabel(
      typeof value['label'] === 'string'
        ? value['label']
        : (typeof value['text'] === 'string' ? value['text'] : (typeof value['condition'] === 'string' ? value['condition'] : null)),
    );
    const normalizedCondition = this.normalizeEdgeLabel(typeof value['condition'] === 'string' ? value['condition'] : null);

    const id = this.getNodeId(edge) ?? crypto.randomUUID();
    const sourceNodeId = typeof value['sourceNodeId'] === 'string' ? value['sourceNodeId'] : '';
    const targetNodeId = typeof value['targetNodeId'] === 'string' ? value['targetNodeId'] : '';

    return {
      id,
      sourceNodeId,
      targetNodeId,
      condition: normalizedCondition,
      label: normalizedLabel,
      text: normalizedLabel,
    };
  }

  private normalizeEdgeLabel(value: string | null): string | null {
    if (typeof value !== 'string') {
      return null;
    }

    const normalized = value.trim();
    return normalized.length > 0 ? normalized : null;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private toDiagramNode(node: DiagramNode): any {
    const rawCategory = typeof node.category === 'string' ? node.category.trim() : '';
    const rawType = typeof node.type === 'string' ? node.type.trim() : '';
    const categoryUpper = rawCategory.toUpperCase();
    const typeUpper = rawType.toUpperCase();
    const nodeId = this.getNodeId(node as unknown as object);

    const isPool = nodeId === CanvasComponent.POOL_MASTER_ID
      || categoryUpper === 'POOL'
      || typeUpper === 'POOL';
    const isSwimlane = categoryUpper === 'SWIMLANE'
      || typeUpper === 'SWIMLANE'
      || categoryUpper === 'LANE'
      || typeUpper === 'LANE';

    const normalizedCategory = (() => {
      if (isPool) {
        return 'Pool';
      }

      if (isSwimlane) {
        return 'Lane';
      }

      if (typeof node.category === 'string' && node.category.trim()) {
        return node.category;
      }

      if (typeof node.type === 'string' && node.type.trim()) {
        return node.type;
      }

      return 'ACTION';
    })();

    const explicitSize = typeof node.size === 'string' && node.size.trim()
      ? node.size
      : null;
    const numericWidth = typeof node.width === 'number' && Number.isFinite(node.width)
      ? node.width
      : null;
    const numericHeight = typeof node.height === 'number' && Number.isFinite(node.height)
      ? node.height
      : null;
    const sizeFromDimensions = numericWidth !== null && numericHeight !== null
      ? go.Size.stringify(new go.Size(numericWidth, numericHeight))
      : null;
    const normalizedSize = explicitSize ?? sizeFromDimensions;
    const groupFromNode = typeof node.group === 'string' && node.group.trim() ? node.group : null;
    const groupFromParent = typeof node.parentId === 'string' && node.parentId.trim() ? node.parentId : null;
    const group: string | undefined = isPool
      ? undefined
      : (isSwimlane
      ? CanvasComponent.POOL_MASTER_ID
      : (groupFromNode ?? groupFromParent ?? undefined));

    // text is the label shown in the swimlane header; must be string | undefined (not null).
    const rawText = isSwimlane ? node.label : undefined;
    const text: string | undefined = rawText ?? undefined;

    const hydratedNode = {
      ...node,
      category: normalizedCategory,
      isGroup: isSwimlane || isPool,
      group,
      expanded: isSwimlane,
      text,
      size: normalizedSize,
      width: numericWidth,
      height: numericHeight,
      type: isPool ? 'POOL' : node.type,
      parentId: isSwimlane ? null : node.parentId,
      label: isPool
        ? (typeof node.label === 'string' && node.label.trim() ? node.label : 'Pool Master')
        : node.label,
      documentPermission: node.documentPermission,
    };

    if (group === undefined) {
      delete hydratedNode.group;
    }

    return hydratedNode;
  }

  private toBackendNode(node: object): DiagramNode {
    const value = node as Record<string, unknown>;
    const preserved = this.cloneBackendSafeNode(value);
    const id = this.getNodeId(node) ?? crypto.randomUUID();
    const category = typeof value['category'] === 'string' ? value['category'] : 'ACTION';
    const typeRaw = typeof value['type'] === 'string' ? value['type'] : '';
    const categoryUpper = category.toUpperCase();
    const typeUpper = typeRaw.toUpperCase();
    const isLane = categoryUpper === 'LANE'
      || categoryUpper === 'SWIMLANE'
      || typeUpper === 'LANE'
      || typeUpper === 'SWIMLANE';
    const parentFromGroup = typeof value['group'] === 'string' && value['group'] !== CanvasComponent.POOL_MASTER_ID
      ? value['group']
      : null;
    const parentFromData = typeof value['parentId'] === 'string' && value['parentId'].trim()
      ? value['parentId']
      : null;
    const parentId = isLane
      ? null
      : (parentFromGroup ?? parentFromData);
    const group = isLane ? null : parentId;
    const type = isLane
      ? 'SWIMLANE'
      : (typeof value['type'] === 'string' ? value['type'] : category);
    const normalizedCategory = isLane ? 'SWIMLANE' : category;

    const loc = typeof value['loc'] === 'string' && value['loc'].trim()
      ? value['loc']
      : null;
    const explicitSize = typeof value['size'] === 'string' && value['size'].trim()
      ? value['size']
      : null;
    const parsedSize = (() => {
      if (!explicitSize) {
        return null;
      }

      try {
        return go.Size.parse(explicitSize);
      } catch {
        return null;
      }
    })();
    const width = typeof value['width'] === 'number' && Number.isFinite(value['width'])
      ? value['width']
      : (parsedSize?.width ?? null);
    const height = typeof value['height'] === 'number' && Number.isFinite(value['height'])
      ? value['height']
      : (parsedSize?.height ?? null);
    const size = explicitSize ?? (width !== null && height !== null ? go.Size.stringify(new go.Size(width, height)) : null);
    const actionType = type === 'ACTION'
      ? (this.normalizeActionType(value['actionType']) ?? 'FORM')
      : null;
    const conditions = Array.isArray(value['conditions'])
      ? value['conditions'].filter((entry): entry is string => typeof entry === 'string')
      : null;
    const decisionType = value['decisionType'] === 'LOOP'
      ? 'LOOP'
      : (value['decisionType'] === 'CONDITIONAL' ? 'CONDITIONAL' : null);
    const loopCount = typeof value['loopCount'] === 'number' && Number.isFinite(value['loopCount'])
      ? Math.max(1, Math.trunc(value['loopCount']))
      : null;
    const formSchema = this.normalizeFormSchema(value['formSchema']);

    return {
      ...preserved,
      id,
      type,
      category: normalizedCategory,
      departmentId: typeof value['departmentId'] === 'string' ? value['departmentId'] : null,
      parentId,
      group,
      loc,
      size,
      width,
      height,
      label: typeof value['label'] === 'string' ? value['label'] : null,
      description: typeof value['description'] === 'string' ? value['description'] : null,
      formSchema,
      prerequisites: (value['prerequisites'] as DiagramNode['prerequisites']) ?? null,
      actionType,
      conditions,
      decisionType,
      loopCount,
      documentPermission: typeof value['documentPermission'] === 'string' ? value['documentPermission'] : 'VIEW_ONLY',
    };
  }

  private normalizeFormSchema(value: unknown): FormSchemaField[] {
    if (!Array.isArray(value)) {
      return [];
    }

    return value
      .map((entry) => {
        if (!entry || typeof entry !== 'object') {
          return null;
        }

        const candidate = entry as Record<string, unknown>;
        const fieldName = typeof candidate['fieldName'] === 'string' ? candidate['fieldName'].trim() : '';
        const description = typeof candidate['description'] === 'string' ? candidate['description'].trim() : '';
        const rawType = typeof candidate['fieldType'] === 'string' ? candidate['fieldType'].trim().toUpperCase() : '';
        const fieldType = rawType === 'TEXT' || rawType === 'NUMBER' || rawType === 'DROPDOWN' || rawType === 'CHECKBOX' || rawType === 'FILE'
          ? rawType
          : 'TEXT';
        const required = candidate['required'] === true;
        const options = Array.isArray(candidate['options'])
          ? candidate['options'].filter((option): option is string => typeof option === 'string').map((option) => option.trim()).filter((option) => option.length > 0)
          : [];

        if (!fieldName || !description) {
          return null;
        }

        return {
          fieldName,
          description,
          fieldType,
          required,
          options: fieldType === 'DROPDOWN' ? options : [],
        } as FormSchemaField;
      })
      .filter((entry): entry is FormSchemaField => !!entry);
  }

  private normalizeActionType(value: unknown): 'FORM' | 'UPLOAD_DOCUMENT' | 'REGISTER_DATA' | 'APPROVAL' | 'NOTIFICATION' | null {
    if (typeof value !== 'string') {
      return null;
    }

    const normalized = value.trim().toUpperCase().replace(/[\s-]+/g, '_');
    if (normalized === 'FORM' || normalized === 'FORMULARIO') {
      return 'FORM';
    }
    if (normalized === 'UPLOAD_DOCUMENT' || normalized === 'UPLOADDOC' || normalized === 'DOCUMENT' || normalized === 'DOCUMENTO') {
      return 'UPLOAD_DOCUMENT';
    }
    if (normalized === 'REGISTER_DATA' || normalized === 'REGISTER' || normalized === 'REGISTRO_DATOS') {
      return 'REGISTER_DATA';
    }
    if (normalized === 'APPROVAL' || normalized === 'APROBACION') {
      return 'APPROVAL';
    }
    if (normalized === 'NOTIFICATION' || normalized === 'NOTIFICACION') {
      return 'NOTIFICATION';
    }

    return null;
  }

  private cloneBackendSafeNode(value: Record<string, unknown>): Record<string, unknown> {
    const copy: Record<string, unknown> = { ...value };
    delete copy['key'];
    delete copy['isGroup'];
    delete copy['expanded'];
    delete copy['text'];
    delete copy['__gohashid'];
    return copy;
  }

  private getNodeId(node: object): string | null {
    const value = node as Record<string, unknown>;
    const id = value['id'] ?? value['_id'] ?? value['key'];

    if (typeof id === 'string' && id.trim()) {
      return id;
    }

    if (id && typeof id === 'object') {
      const oid = (id as Record<string, unknown>)['$oid'];
      if (typeof oid === 'string' && oid.trim()) {
        return oid;
      }
    }

    return null;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private ensurePoolMaster(nodes: any[]): any[] {
    const poolIndex = nodes.findIndex((node) => this.getNodeId(node) === CanvasComponent.POOL_MASTER_ID);
    if (poolIndex >= 0) {
      const existing = nodes[poolIndex] as Record<string, unknown>;
      nodes[poolIndex] = {
        ...existing,
        id: CanvasComponent.POOL_MASTER_ID,
        type: 'POOL',
        category: 'Pool',
        parentId: null,
        group: null,
        loc: typeof existing['loc'] === 'string' && String(existing['loc']).trim() ? existing['loc'] : '0 0',
        label: typeof existing['label'] === 'string' && existing['label'].trim() ? existing['label'] : 'Pool Master',
        description: null,
        formSchema: Array.isArray(existing['formSchema']) ? existing['formSchema'] : [],
        prerequisites: existing['prerequisites'] ?? null,
        isGroup: true,
      };

      return nodes;
    }

    return [
      {
        id: CanvasComponent.POOL_MASTER_ID,
        type: 'POOL',
        category: 'Pool',
        parentId: null,
        label: 'Pool Master',
        description: null,
        formSchema: [],
        prerequisites: null,
        isGroup: true,
        loc: '0 0',
      },
      ...nodes,
    ];
  }
}
