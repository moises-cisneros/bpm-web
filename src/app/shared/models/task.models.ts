export interface ApiErrorResponse {
  type: string;
  title: string;
  detail: string;
  instance?: string;
  timestamp: string;
  status: number;
  fields?: Record<string, string>;
}

export interface AvailableTask {
  instanceId: string;
  taskId: string;
  nodeId: string;
  departmentName: string;
  clientName: string;
  policyName: string;
  status: 'AVAILABLE' | string;
  availableAt: string | null;
}

export interface ClaimTaskResponse {
  instanceId: string;
  taskId: string;
  assigneeId: string;
  departmentName: string;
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
