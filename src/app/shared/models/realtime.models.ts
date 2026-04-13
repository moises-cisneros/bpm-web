export interface TicketNotification {
  taskId: string;
  nodeId: string;
  departmentName: string;
  availableAt: string;
}

export type DiagramNodeType = 'SWIMLANE' | 'START' | 'ACTION' | 'DECISION' | 'END' | string;
export type DiagramNodeCategory = 'SWIMLANE' | 'START' | 'END' | 'ACTION' | 'DECISION' | 'PARALLEL' | string;

export interface DiagramPrerequisites {
  mode: 'ALL' | 'ANY' | string;
  nodeIds: string[];
}

export interface DiagramNode {
  id: string;
  type: DiagramNodeType;
  category: DiagramNodeCategory;
  departmentName: string | null;
  parentId: string | null;
  label: string;
  formSchema: unknown[];
  prerequisites: DiagramPrerequisites | null;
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

export interface User {
  email: string;
  role: 'ROLE_ADMIN' | 'ROLE_FUNCIONARIO' | string;
  fullName: string;
}

export interface Policy {
  id: string;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
}
