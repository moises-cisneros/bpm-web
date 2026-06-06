import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { ApiService } from './api.service';
import { environment } from '../../../environments/environment';
import type {
  AnalyticsFilters,
  BottleneckNodeMetric,
  KpiMetrics,
  NlReportResponse,
  PriorityRecommendation,
  ProcessRiskAssessment,
} from '../../shared/models/analytics.models';

@Injectable({ providedIn: 'root' })
export class AnalyticsService {
  private readonly api = inject(ApiService);
  private readonly http = inject(HttpClient);

  getKpiOverview(filters: AnalyticsFilters): Observable<KpiMetrics> {
    return this.api.get<KpiMetrics>(this.buildQuery('/api/v1/analytics/kpi', filters));
  }

  getBottleneckMetrics(filters: AnalyticsFilters): Observable<BottleneckNodeMetric[]> {
    return this.api.get<BottleneckNodeMetric[]>(this.buildQuery('/api/v1/analytics/bottlenecks', filters));
  }

  getRiskAssessments(filters: AnalyticsFilters): Observable<ProcessRiskAssessment[]> {
    return this.api.get<ProcessRiskAssessment[]>(this.buildQuery('/api/v1/analytics/risk', filters));
  }

  getPriorityRecommendations(filters: AnalyticsFilters): Observable<PriorityRecommendation[]> {
    return this.api.get<PriorityRecommendation[]>(this.buildQuery('/api/v1/analytics/priority', filters));
  }

  generateNlReport(payload: { prompt: string; audioBase64?: string }): Observable<NlReportResponse> {
    return this.http.post<NlReportResponse>(
      `${environment.apiBaseUrl}/api/v1/ai/reports/generate`,
      payload,
    );
  }

  executeDiagramCommand(payload: { prompt: string; policyId: string; audioBase64?: string }): Observable<{ commands: unknown[]; explanation?: string }> {
    return this.http.post<{ commands: unknown[]; explanation?: string }>(
      `${environment.apiBaseUrl}/api/v1/ai/diagram/execute-command`,
      payload,
    );
  }

  voiceFormFill(audioBase64: string, schema: unknown): Observable<Record<string, string>> {
    return this.http.post<Record<string, string>>(
      `${environment.apiBaseUrl}/api/v1/ai/voice/form-fill`,
      { audioBase64, schema },
    );
  }

  private buildQuery(path: string, filters: AnalyticsFilters): string {
    const params = new URLSearchParams();
    if (filters.policyId) params.set('policyId', filters.policyId);
    if (filters.departmentId) params.set('departmentId', filters.departmentId);
    if (filters.fromDate) params.set('fromDate', filters.fromDate);
    if (filters.toDate) params.set('toDate', filters.toDate);
    const query = params.toString();
    return query ? `${path}?${query}` : path;
  }
}
