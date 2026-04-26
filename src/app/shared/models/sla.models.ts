export interface PolicyPublishRequest {
  expiresAt: string;
  slaConfiguration: Record<string, number>;
}

export interface AdminTaskKpi {
  instanceId: string;
  taskId: string;
  nodeId: string;
  departmentId: string;
  assigneeId: string | null;
  clientName: string;
  policyName: string;
  status: string;
  assignedAt: string | null;
  deadline: string | null;
  overdue: boolean;
}

export interface ReassignTaskRequest {
  newDeadlineMinutes: number;
}

export interface ReassignTaskResponse {
  instanceId: string;
  taskId: string;
  status: string;
  message: string;
}
