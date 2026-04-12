export interface TicketNotification {
  taskId: string;
  nodeId: string;
  departmentName: string;
  availableAt: string;
}

export type DiagramNodeType = 'START' | 'ACTION' | 'DECISION' | 'END' | string;

export interface DiagramPrerequisites {
  mode: 'ALL' | 'ANY' | string;
  nodeIds: string[];
}

export interface DiagramNode {
  id: string;
  type: DiagramNodeType;
  departmentName: string;
  parentId: string | null;
  label: string;
  formSchema: unknown[];
  prerequisites: DiagramPrerequisites;
}

export interface DiagramEdge {
  id: string;
  sourceNodeId: string;
  targetNodeId: string;
  condition: string | null;
}

export interface DiagramUpdatePayload {
  nodes: DiagramNode[];
  edges: DiagramEdge[];
}

export interface DiagramSnapshot extends DiagramUpdatePayload {
  policyId: string;
}
