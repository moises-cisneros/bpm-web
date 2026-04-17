import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { ApiService } from './api.service';
import {
  normalizePolicies,
  normalizePolicy,
  type CreatePolicyRequest,
  type PolicySummary,
  type UpdatePolicyMetadataRequest,
} from '../../shared/models/policy.models';
import type { DiagramUpdatePayload } from '../../shared/models/realtime.models';

@Injectable({ providedIn: 'root' })
export class PoliciesService {
  private readonly api = inject(ApiService);

  getPolicies(status?: string): Observable<PolicySummary[]> {
    const path = status ? `/api/v1/policies?status=${encodeURIComponent(status)}` : '/api/v1/policies';

    return this.api.get<unknown>(path).pipe(
      map((payload) => normalizePolicies(payload)),
    );
  }

  createPolicy(payload: CreatePolicyRequest): Observable<PolicySummary | null> {
    return this.api.post<unknown>('/api/v1/policies', payload).pipe(
      map((response) => normalizePolicy(response)),
    );
  }

  updatePolicyMetadata(policyId: string, payload: UpdatePolicyMetadataRequest): Observable<PolicySummary | null> {
    return this.api.put<unknown>(`/api/v1/policies/${policyId}/metadata`, payload).pipe(
      map((response) => normalizePolicy(response)),
    );
  }

  deletePolicy(policyId: string): Observable<unknown> {
    return this.api.delete<unknown>(`/api/v1/policies/${policyId}`);
  }

  publishPolicy(policyId: string): Observable<unknown> {
    return this.api.post<unknown>(`/api/v1/policies/${policyId}/publish`, {});
  }

  getPolicyDiagram(policyId: string): Observable<DiagramUpdatePayload> {
    return this.api.get<unknown>(`/api/v1/policies/${policyId}`).pipe(
      map((payload) => this.normalizeDiagramPayload(payload)),
    );
  }

  private normalizeDiagramPayload(payload: unknown): DiagramUpdatePayload {
    const source = (payload && typeof payload === 'object') ? payload as Record<string, unknown> : {};
    const nodes = Array.isArray(source['nodes']) ? source['nodes'] : [];
    const edges = Array.isArray(source['edges']) ? source['edges'] : [];

    return {
      nodes: nodes as DiagramUpdatePayload['nodes'],
      edges: edges as DiagramUpdatePayload['edges'],
      isClearAll: false,
    };
  }
}
