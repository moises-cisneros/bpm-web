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
  departmentId?: string | null;
  parentId: string | null;
  group: string | null;
  loc?: string | null;
  size?: string | null;
  width?: number | null;
  height?: number | null;
  label: string | null;
  description: string | null;
  formSchema: unknown[];
  prerequisites: DiagramPrerequisites | null;
  actionType?: string | null;
  actionName?: string | null;
  decisionType?: 'CONDITIONAL' | 'LOOP' | null;
  loopCount?: number | null;
  conditions?: string[] | null;
  [key: string]: unknown;
}

export interface DiagramEdge {
  id: string;
  sourceNodeId: string;
  targetNodeId: string;
  condition: string | null;
  label?: string | null;
  text?: string | null;
}

export interface DiagramUpdatePayload {
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  applyChanges?: boolean;
  isClearAll: boolean;
  clientSessionId?: string;
}

export interface DiagramSnapshot extends DiagramUpdatePayload {
  policyId: string;
  sessionId?: string;
  clientSessionId?: string;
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
