export interface AiDiagramCommandRequest {
  prompt: string;
  policyId: string;
}

export interface AiDiagramCommandResponse {
  commands: DiagramCommand[];
  explanation: string;
}

export type DiagramCommandAction = 'add_node' | 'add_edge' | 'delete_node' | 'move_node' | string;

export interface DiagramCommandBase {
  action: DiagramCommandAction;
}

export interface AddNodeCommand extends DiagramCommandBase {
  action: 'add_node';
  id?: string;
  nodeId?: string;
  nodeType: 'ACTION' | 'DECISION' | 'START' | 'END' | string;
  label: string;
  departmentName: string;
  parentId?: string | null;
  afterNodeId?: string;
  position?: string;
}

export interface AddEdgeCommand extends DiagramCommandBase {
  action: 'add_edge';
  id?: string;
  sourceNodeId: string;
  targetNodeId: string;
  condition: string | null;
}

export interface DeleteNodeCommand extends DiagramCommandBase {
  action: 'delete_node';
  nodeId: string;
}

export interface MoveNodeCommand extends DiagramCommandBase {
  action: 'move_node';
  nodeId: string;
  position: string;
}

export type DiagramCommand = AddNodeCommand | AddEdgeCommand | DeleteNodeCommand | MoveNodeCommand | DiagramCommandBase;
