import { Injectable, inject } from '@angular/core';
import { HttpHeaders } from '@angular/common/http';
import type { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { ApiService } from '../../../core/api/api.service';
import { AuthService } from '../../../core/auth/auth.service';
import {
  normalizePolicies,
  normalizePolicy,
  type CreatePolicyRequest,
  type PolicySummary,
  type UpdatePolicyMetadataRequest,
} from '../../../features/policies/models/policy.model';
import type { DiagramUpdatePayload } from '../../../shared/models/realtime.models';
import type {
  AdminTaskKpi,
  PolicyPublishRequest,
  ReassignTaskRequest,
  ReassignTaskResponse,
} from '../../../shared/models/sla.models';
import type { DepartmentStatus } from '../../../shared/models/dashboard.models';

@Injectable({ providedIn: 'root' })
export class PoliciesService {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);

  getPolicies(status?: string): Observable<PolicySummary[]> {
    const path = status ? `/policies?status=${encodeURIComponent(status)}` : '/policies';

    return this.api.get<unknown>(path).pipe(
      map((payload) => normalizePolicies(payload)),
    );
  }

  getSharedPolicies(): Observable<PolicySummary[]> {
    return this.api.get<unknown>('/policies/shared').pipe(
      map((payload) => normalizePolicies(payload)),
    );
  }

  getMyPolicies(): Observable<PolicySummary[]> {
    return this.api.get<unknown>('/policies/me').pipe(
      map((payload) => normalizePolicies(payload)),
    );
  }

  createPolicy(payload: CreatePolicyRequest): Observable<PolicySummary | null> {
    return this.api.post<unknown>('/policies', payload).pipe(
      map((response) => normalizePolicy(response)),
    );
  }

  updatePolicyMetadata(policyId: string, payload: UpdatePolicyMetadataRequest): Observable<PolicySummary | null> {
    return this.api.put<unknown>(`/policies/${policyId}/metadata`, payload).pipe(
      map((response) => normalizePolicy(response)),
    );
  }

  clonePolicy(policyId: string): Observable<PolicySummary | null> {
    return this.api.post<unknown>(`/policies/${policyId}/clone`, {}, {
      headers: this.buildAuthHeaders(),
    }).pipe(
      map((response) => normalizePolicy(response)),
    );
  }

  updateCollaborators(policyId: string, payload: { userId: string }): Observable<unknown> {
    return this.api.put<unknown>(`/policies/${policyId}/collaborators`, payload, {
      headers: this.buildAuthHeaders(),
    });
  }

  deletePolicy(policyId: string): Observable<unknown> {
    return this.api.delete<unknown>(`/policies/${policyId}`);
  }

  publishPolicy(policyId: string, payload: PolicyPublishRequest): Observable<unknown> {
    return this.api.post<unknown>(`/policies/${policyId}/publish`, payload, {
      headers: this.buildAuthHeaders(),
    });
  }

  getAdminTasksKpi(): Observable<AdminTaskKpi[]> {
    return this.api.get<AdminTaskKpi[]>('/tasks/admin/kpi');
  }

  reassignTask(taskId: string, payload: ReassignTaskRequest): Observable<ReassignTaskResponse> {
    return this.api.post<ReassignTaskResponse>(`/tasks/${taskId}/reassign`, payload);
  }

  getDepartmentsStatus(): Observable<DepartmentStatus[]> {
    return this.api.get<DepartmentStatus[]>('/dashboard/departments-status');
  }

  getDraftPolicyDiagram(policyId: string): Observable<DiagramUpdatePayload> {
    return this.api.get<unknown>(`/policies/drafts/${policyId}`, {
      headers: this.buildAuthHeaders(),
    }).pipe(
      map((payload) => this.normalizeDiagramPayload(payload)),
    );
  }

  updateDraftPolicyDiagram(policyId: string, payload: DiagramUpdatePayload): Observable<unknown> {
    return this.api.put<unknown>(`/policies/drafts/${policyId}`, payload, {
      headers: this.buildAuthHeaders(),
    });
  }

  getPolicyDiagram(policyId: string): Observable<DiagramUpdatePayload> {
    return this.api.get<unknown>(`/policies/${policyId}`).pipe(
      map((payload) => this.normalizeDiagramPayload(payload)),
    );
  }

  private normalizeDiagramPayload(payload: unknown): DiagramUpdatePayload {
    const source = (payload && typeof payload === 'object') ? payload as Record<string, unknown> : {};
    const nodes = Array.isArray(source['nodes']) ? source['nodes'] : [];
    const edges = Array.isArray(source['edges']) ? source['edges'] : [];

    const normalizedNodes = nodes
      .map((entry) => this.normalizeNodeId(entry))
      .filter((entry): entry is DiagramUpdatePayload['nodes'][number] => !!entry);

    const normalizedEdges = edges
      .map((entry) => this.normalizeEdgeId(entry))
      .filter((entry): entry is DiagramUpdatePayload['edges'][number] => !!entry);

    return {
      nodes: normalizedNodes,
      edges: normalizedEdges,
      isClearAll: false,
    };
  }

  private buildAuthHeaders(): HttpHeaders {
    const tokenFromSession = (() => {
      if (typeof localStorage === 'undefined') {
        return null;
      }

      const raw = localStorage.getItem('auth_session');
      if (!raw) {
        return null;
      }

      try {
        const parsed = JSON.parse(raw) as { token?: unknown };
        return typeof parsed.token === 'string' ? parsed.token : null;
      } catch {
        return null;
      }
    })();

    const token = this.auth.getToken()
      ?? tokenFromSession
      ?? (typeof localStorage !== 'undefined' ? localStorage.getItem('auth_token') : null);

    return token
      ? new HttpHeaders({ Authorization: `Bearer ${token}` })
      : new HttpHeaders();
  }

  private normalizeNodeId(entry: unknown): DiagramUpdatePayload['nodes'][number] | null {
    if (!entry || typeof entry !== 'object') {
      return null;
    }

    const value = entry as Record<string, unknown>;
    const id = this.extractId(value);
    if (!id) {
      return null;
    }

    return {
      ...(value as DiagramUpdatePayload['nodes'][number]),
      id,
    };
  }

  private normalizeEdgeId(entry: unknown): DiagramUpdatePayload['edges'][number] | null {
    if (!entry || typeof entry !== 'object') {
      return null;
    }

    const value = entry as Record<string, unknown>;
    const id = this.extractId(value);
    const sourceNodeId = this.extractString(value['sourceNodeId']);
    const targetNodeId = this.extractString(value['targetNodeId']);
    if (!sourceNodeId || !targetNodeId) {
      return null;
    }

    const condition = typeof value['condition'] === 'string'
      ? value['condition']
      : null;

    return {
      id: id ?? `${sourceNodeId}->${targetNodeId}`,
      sourceNodeId,
      targetNodeId,
      condition,
    };
  }

  private extractId(value: Record<string, unknown>): string | null {
    return this.extractString(value['id'])
      ?? this.extractString(value['_id']);
  }

  private extractString(candidate: unknown): string | null {
    if (typeof candidate === 'string' && candidate.trim()) {
      return candidate;
    }

    if (candidate && typeof candidate === 'object') {
      const asObject = candidate as Record<string, unknown>;
      const oid = asObject['$oid'];
      if (typeof oid === 'string' && oid.trim()) {
        return oid;
      }
    }

    return null;
  }
}
