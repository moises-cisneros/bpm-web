import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import { ApiService } from '../../core/api/api.service';
import type { DocumentAuditEntry, DocumentRecord } from '../../shared/models/document.models';

@Injectable({ providedIn: 'root' })
export class DocumentsService {
  private readonly api = inject(ApiService);

  listByProcess(processInstanceId: string): Observable<DocumentRecord[]> {
    return this.api.get<DocumentRecord[]>(`/api/v1/documents/process/${processInstanceId}`);
  }

  getSignedDownloadUrl(documentId: string): Observable<{ url: string }> {
    return this.api.get<{ url: string }>(`/api/v1/documents/${documentId}/download-url`);
  }

  getAuditLog(filters: {
    processInstanceId?: string;
    userId?: string;
    action?: string;
    fromDate?: string;
    toDate?: string;
  }): Observable<DocumentAuditEntry[]> {
    const params = new URLSearchParams();
    if (filters.processInstanceId) params.set('processInstanceId', filters.processInstanceId);
    if (filters.userId) params.set('userId', filters.userId);
    if (filters.action) params.set('action', filters.action);
    if (filters.fromDate) params.set('fromDate', filters.fromDate);
    if (filters.toDate) params.set('toDate', filters.toDate);
    const query = params.toString();
    return this.api.get<DocumentAuditEntry[]>(`/api/v1/documents/audit${query ? `?${query}` : ''}`);
  }
}
