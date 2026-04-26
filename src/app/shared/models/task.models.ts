export interface ApiErrorResponse {
  type: string;
  title: string;
  detail: string;
  instance?: string;
  timestamp: string;
  status: number;
  fields?: Record<string, string>;
}

export interface TaskSummaryResponse {
  instanceId: string;
  taskId: string;
  policyName: string;
  actionDescription: string;
  status: 'AVAILABLE' | 'IN_PROGRESS' | 'COMPLETED' | string;
  deadline: string | null;
  overdue: boolean;
  departmentId: string;
}

export interface ClaimTaskResponse {
  instanceId: string;
  taskId: string;
  assigneeId: string;
  departmentId: string;
  status: 'IN_PROGRESS' | string;
  message: string;
}

export interface CompleteTaskRequest {
  formData: Record<string, string>;
}

export interface CompleteTaskResponse {
  instanceId: string;
  taskId: string;
  taskStatus: 'COMPLETED' | string;
  instanceStatus: 'ACTIVE' | 'COMPLETED' | 'CANCELLED' | string;
  message: string;
}
