import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, EventEmitter, Inject, Input, NgZone, Output, PLATFORM_ID, ViewChild, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import * as go from 'gojs';
import { initDiagram } from './gojs-config/diagram-factory';
import type { DiagramUpdatePayload, DiagramNode, DiagramEdge } from '../../../shared/models/realtime.models';
import { DiagramCommandService } from '../../../core/api/diagram-command.service';
import { DiagramSyncService } from '../../../core/stomp/diagram-sync.service';
import type { DiagramCommand } from '../../../shared/models/diagram-command.models';
import type { NodePropertyUpdate, PaletteDragPayload, SelectedNodeInfo, UmlElementType } from '../../../shared/models/designer.models';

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
  private viewInitialized = false;
  private diagramInitialized = false;
  private canBoot = false;
  private pendingExternalPayload: DiagramUpdatePayload | null = null;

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

    this.zone.runOutsideAngular(() => {
      this.diagram?.addModelChangedListener((event) => {
        if (this.sync.isInitializing || !event.isTransactionFinished || this.isApplyingRemoteChange) {
          return;
        }

        const snapshot = this.getSnapshot();
        if (!snapshot) {
          return;
        }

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
    });

    if (this.pendingExternalPayload) {
      const pending = this.pendingExternalPayload;
      this.pendingExternalPayload = null;
      this.applyExternalChanges(pending);
    }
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
      model.linkDataArray = payload.edges as unknown as object[];
      model.commitTransaction('remote-sync');
    });
    this.isApplyingRemoteChange = false;
  }

  setReadOnly(value: boolean): void {
    this.readOnly = value;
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

      model.startTransaction('update-node-properties');
      if (typeof update.label === 'string' && update.label.trim()) {
        model.setDataProperty(node, 'label', update.label.trim());
      }
      if (typeof update.departmentName === 'string' && update.departmentName.trim()) {
        model.setDataProperty(node, 'departmentName', update.departmentName.trim());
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

    if (payload.kind === 'department' && payload.departmentName) {
      this.createSwimlane(payload.departmentName, docPoint);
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

  private createSwimlane(departmentName: string, point: go.Point): void {
    if (!this.diagram) {
      return;
    }

    this.zone.runOutsideAngular(() => {
      const model = this.diagram?.model as go.GraphLinksModel;
      if (!model) {
        return;
      }

      model.startTransaction('add-swimlane');
      model.addNodeData({
        id: crypto.randomUUID(),
        key: crypto.randomUUID(),
        type: 'SWIMLANE',
        category: 'Lane',
        isGroup: true,
        group: CanvasComponent.POOL_MASTER_ID,
        expanded: true,
        label: departmentName,
        description: null,
        departmentName,
        parentId: null,
        size: '280 120',
        formSchema: [],
        prerequisites: { mode: 'ALL', nodeIds: [] },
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
    const departmentName = lane?.departmentName ?? 'General';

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
        departmentName,
        parentId: laneId,
        group: laneId,
        size: '120 52',
        formSchema: [],
        prerequisites: { mode: 'ALL', nodeIds: [] },
        loc: go.Point.stringify(point),
      });
      model.commitTransaction('add-uml-node');
    });
  }

  private findLaneAtPoint(point: go.Point): { id: string; departmentName: string } | null {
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
    const departmentName = typeof groupData['departmentName'] === 'string' ? groupData['departmentName'] : '';

    if (!id || !departmentName) {
      return null;
    }

    return { id, departmentName };
  }

  private defaultLabel(type: UmlElementType): string {
    if (type === 'START') return 'Inicio';
    if (type === 'END') return 'Fin';
    if (type === 'DECISION') return 'Decisión';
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
      label: typeof data['label'] === 'string' ? data['label'] : '',
      departmentName: typeof data['departmentName'] === 'string' ? data['departmentName'] : '',
      parentId: typeof data['parentId'] === 'string' ? data['parentId'] : null,
    };
  }

  private getSnapshot(): DiagramUpdatePayload | null {
    if (!this.diagram) {
      return null;
    }

    const model = this.diagram.model as go.GraphLinksModel;
    return {
      nodes: (model.nodeDataArray as unknown as object[])
        .filter((node) => this.getNodeId(node) !== CanvasComponent.POOL_MASTER_ID)
        .map((node) => this.toBackendNode(node)),
      edges: [...(model.linkDataArray as unknown as DiagramEdge[])],
      isClearAll: false,
    };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private toDiagramNode(node: DiagramNode): any {
    const isSwimlane = node.category === 'SWIMLANE' || node.type === 'SWIMLANE';

    const laneCategory = isSwimlane ? 'Lane' : node.category;
    const groupFromNode = typeof node.group === 'string' && node.group.trim() ? node.group : null;
    const groupFromParent = typeof node.parentId === 'string' && node.parentId.trim() ? node.parentId : null;
    const group: string | undefined = isSwimlane
      ? CanvasComponent.POOL_MASTER_ID
      : (groupFromNode ?? groupFromParent ?? undefined);

    // text is the label shown in the swimlane header; must be string | undefined (not null).
    const rawText = isSwimlane ? (node.departmentName ?? node.label) : undefined;
    const text: string | undefined = rawText ?? undefined;

    const hydratedNode = {
      ...node,
      category: laneCategory,
      isGroup: isSwimlane,
      group,
      expanded: isSwimlane,
      text,
    };

    if (group === undefined) {
      delete hydratedNode.group;
    }

    return hydratedNode;
  }

  private toBackendNode(node: object): DiagramNode {
    const value = node as Record<string, unknown>;
    const id = this.getNodeId(node) ?? crypto.randomUUID();
    const category = typeof value['category'] === 'string' ? value['category'] : 'ACTION';
    const isLane = category === 'Lane';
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
    const size = typeof value['size'] === 'string' && value['size'].trim()
      ? value['size']
      : null;

    return {
      id,
      type,
      category: normalizedCategory,
      departmentName: typeof value['departmentName'] === 'string' ? value['departmentName'] : null,
      parentId,
      group,
      loc,
      size,
      label: typeof value['label'] === 'string' ? value['label'] : null,
      description: typeof value['description'] === 'string' ? value['description'] : null,
      formSchema: Array.isArray(value['formSchema']) ? value['formSchema'] : [],
      prerequisites: (value['prerequisites'] as DiagramNode['prerequisites']) ?? null,
    };
  }

  private getNodeId(node: object): string | null {
    const value = node as Record<string, unknown>;
    const id = value['id'] ?? value['key'];
    return typeof id === 'string' ? id : null;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private ensurePoolMaster(nodes: any[]): any[] {
    const exists = nodes.some((node) => this.getNodeId(node) === CanvasComponent.POOL_MASTER_ID);
    if (exists) {
      return nodes;
    }

    return [
      {
        id: CanvasComponent.POOL_MASTER_ID,
        type: 'POOL',
        category: 'Pool',
        departmentName: null,
        parentId: null,
        label: 'Pool Master',
        description: null,
        formSchema: [],
        prerequisites: null,
        isGroup: true,
      },
      ...nodes,
    ];
  }
}
