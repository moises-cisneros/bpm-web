export interface KpiMetrics {
  activeProcesses: number;
  averageCompletionHours: number;
  completedThisMonth: number;
  overdueTasks: number;
}

export interface BottleneckNodeMetric {
  nodeId: string;
  nodeLabel: string;
  averageHours: number;
  taskCount: number;
}

export interface AnalyticsFilters {
  policyId?: string;
  departmentId?: string;
  fromDate?: string;
  toDate?: string;
}

export type RiskLevel = 'BAJO' | 'MEDIO' | 'ALTO';

export interface ProcessRiskAssessment {
  processInstanceId: string;
  policyName: string;
  riskLevel: RiskLevel;
  score: number;
}

export interface PriorityRecommendation {
  processInstanceId: string;
  taskId: string;
  policyName: string;
  reason: string;
  priorityScore: number;
}

export interface NlReportResponse {
  columns: string[];
  rows: Record<string, string | number | boolean | null>[];
  summary?: string;
}
