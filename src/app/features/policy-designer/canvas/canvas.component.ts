import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, EventEmitter, NgZone, Output, ViewChild, inject } from '@angular/core';
import * as go from 'gojs';
import { initDiagram } from './gojs-config/diagram-factory';
import type { DiagramUpdatePayload, DiagramNode, DiagramEdge } from '../../../shared/models/realtime.models';
import { DiagramCommandService } from '../../../core/api/diagram-command.service';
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
      :host { display:block; min-height: 420px; background: var(--surface); }
      .diagram-host { width: 100%; height: 100%; min-height: 420px; }
    `,
  ],
})
export class CanvasComponent implements AfterViewInit {
  @ViewChild('diagramHost', { static: true }) private readonly hostRef!: ElementRef<HTMLDivElement>;

  private readonly zone = inject(NgZone);
  private readonly commandService = inject(DiagramCommandService);
  private diagram: go.Diagram | null = null;
  private isApplyingRemoteChange = false;

  @Output() readonly localChange = new EventEmitter<DiagramUpdatePayload>();
  @Output() readonly selectedNodeChange = new EventEmitter<SelectedNodeInfo | null>();

  ngAfterViewInit(): void {
    this.diagram = initDiagram(this.zone, this.hostRef.nativeElement);

    this.zone.runOutsideAngular(() => {
      this.diagram?.addModelChangedListener((event) => {
        if (!event.isTransactionFinished || this.isApplyingRemoteChange) {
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
  }

  applyExternalChanges(payload: DiagramUpdatePayload): void {
    if (!this.diagram) {
      return;
    }

    this.isApplyingRemoteChange = true;
    this.zone.runOutsideAngular(() => {
      const model = this.diagram?.model as go.GraphLinksModel;
      if (!model) {
        return;
      }

      model.startTransaction('remote-sync');
      model.nodeDataArray = payload.nodes as unknown as object[];
      model.linkDataArray = payload.edges as unknown as object[];
      model.commitTransaction('remote-sync');
    });
    this.isApplyingRemoteChange = false;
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
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'copy';
    }
  }

  onDrop(event: DragEvent): void {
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
        category: 'SWIMLANE',
        isGroup: true,
        label: departmentName,
        departmentName,
        parentId: null,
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
        departmentName,
        parentId: laneId,
        group: laneId,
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
      nodes: [...(model.nodeDataArray as unknown as DiagramNode[])],
      edges: [...(model.linkDataArray as unknown as DiagramEdge[])],
    };
  }

  private getNodeId(node: object): string | null {
    const value = node as Record<string, unknown>;
    const id = value['id'] ?? value['key'];
    return typeof id === 'string' ? id : null;
  }
}
