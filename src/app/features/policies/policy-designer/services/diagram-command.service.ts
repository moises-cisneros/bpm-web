import { Injectable, NgZone, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import * as go from 'gojs';
import { ApiService } from '../../../../core/api/api.service';
import type {
  AddEdgeCommand,
  AddNodeCommand,
  AiDiagramCommandRequest,
  AiDiagramCommandResponse,
  DeleteNodeCommand,
  DiagramCommand,
  MoveNodeCommand,
} from '../../../../features/policies/policy-designer/models/diagram-command.model';

@Injectable({ providedIn: 'root' })
export class DiagramCommandService {
  private readonly api = inject(ApiService);
  private readonly zone = inject(NgZone);

  requestCommands(payload: AiDiagramCommandRequest): Observable<AiDiagramCommandResponse> {
    return this.api.post<AiDiagramCommandResponse>('/ai/diagram/execute-command', payload);
  }

  execute(diagram: go.Diagram, commands: DiagramCommand[]): void {
    this.zone.runOutsideAngular(() => {
      const model = diagram.model as go.GraphLinksModel;
      const lastAddedNodeIds: string[] = [];

      model.startTransaction('ai-command-batch');
      commands.forEach((command) => {
        switch (command.action) {
          case 'add_node':
            if (this.isAddNodeCommand(command)) {
              lastAddedNodeIds.push(this.addNode(model, command));
            }
            break;
          case 'add_edge':
            if (this.isAddEdgeCommand(command)) {
              this.addEdge(model, command, lastAddedNodeIds[lastAddedNodeIds.length - 1]);
            }
            break;
          case 'delete_node':
            if (this.isDeleteNodeCommand(command)) {
              this.deleteNode(model, command);
            }
            break;
          case 'move_node':
            if (this.isMoveNodeCommand(command)) {
              this.moveNode(model, command);
            }
            break;
          default:
            break;
        }
      });
      model.commitTransaction('ai-command-batch');
    });
  }

  private addNode(model: go.GraphLinksModel, command: AddNodeCommand): string {
    const nodeId = this.resolveNodeId(command);

    model.addNodeData({
      key: nodeId,
      id: nodeId,
      type: command.nodeType,
      category: command.nodeType,
      departmentId: command.departmentId,
      parentId: command.parentId ?? null,
      label: command.label,
      formSchema: [],
      prerequisites: null,
      loc: command.position ?? '0 0',
    });

    if (command.afterNodeId) {
      model.addLinkData({
        id: crypto.randomUUID(),
        key: crypto.randomUUID(),
        sourceNodeId: command.afterNodeId,
        targetNodeId: nodeId,
        from: command.afterNodeId,
        to: nodeId,
        condition: null,
      });
    }

    return nodeId;
  }

  private addEdge(model: go.GraphLinksModel, command: AddEdgeCommand, lastAddedNodeId?: string): void {
    const targetNodeId = command.targetNodeId.startsWith('uuid-new') && lastAddedNodeId
      ? lastAddedNodeId
      : command.targetNodeId;

    model.addLinkData({
      id: command.id ?? crypto.randomUUID(),
      key: command.id ?? crypto.randomUUID(),
      sourceNodeId: command.sourceNodeId,
      targetNodeId,
      from: command.sourceNodeId,
      to: targetNodeId,
      condition: command.condition,
    });
  }

  private deleteNode(model: go.GraphLinksModel, command: DeleteNodeCommand): void {
    const node = model.nodeDataArray.find((item) => this.getNodeId(item) === command.nodeId);
    if (node) {
      model.removeNodeData(node);
    }

    const linksToRemove = model.linkDataArray.filter((item) => {
      const { sourceNodeId, targetNodeId } = this.getEdgeEndpoints(item);
      return sourceNodeId === command.nodeId || targetNodeId === command.nodeId;
    });

    linksToRemove.forEach((link) => model.removeLinkData(link));
  }

  private moveNode(model: go.GraphLinksModel, command: MoveNodeCommand): void {
    const node = model.nodeDataArray.find((item) => this.getNodeId(item) === command.nodeId);
    if (!node) {
      return;
    }

    const nodeRecord = node as Record<string, unknown>;
    model.setDataProperty(node, 'loc', command.position);
    if (typeof nodeRecord['position'] !== 'undefined') {
      model.setDataProperty(node, 'position', command.position);
    }
  }

  private resolveNodeId(command: AddNodeCommand): string {
    if (typeof command.nodeId === 'string' && command.nodeId.trim()) {
      return command.nodeId;
    }
    if (typeof command.id === 'string' && command.id.trim()) {
      return command.id;
    }

    return crypto.randomUUID();
  }

  private getNodeId(node: object): string | null {
    const candidate = node as Record<string, unknown>;
    const id = typeof candidate['id'] === 'string' ? candidate['id'] : candidate['key'];
    return typeof id === 'string' ? id : null;
  }

  private getEdgeEndpoints(edge: object): { sourceNodeId: string | null; targetNodeId: string | null } {
    const candidate = edge as Record<string, unknown>;
    const source = candidate['sourceNodeId'] ?? candidate['from'];
    const target = candidate['targetNodeId'] ?? candidate['to'];

    return {
      sourceNodeId: typeof source === 'string' ? source : null,
      targetNodeId: typeof target === 'string' ? target : null,
    };
  }

  private isAddNodeCommand(command: DiagramCommand): command is AddNodeCommand {
    return typeof (command as AddNodeCommand).nodeType === 'string'
      && typeof (command as AddNodeCommand).label === 'string'
      && typeof (command as AddNodeCommand).departmentId === 'string';
  }

  private isAddEdgeCommand(command: DiagramCommand): command is AddEdgeCommand {
    return typeof (command as AddEdgeCommand).sourceNodeId === 'string'
      && typeof (command as AddEdgeCommand).targetNodeId === 'string';
  }

  private isDeleteNodeCommand(command: DiagramCommand): command is DeleteNodeCommand {
    return typeof (command as DeleteNodeCommand).nodeId === 'string';
  }

  private isMoveNodeCommand(command: DiagramCommand): command is MoveNodeCommand {
    return typeof (command as MoveNodeCommand).nodeId === 'string'
      && typeof (command as MoveNodeCommand).position === 'string';
  }
}
