import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs/operators';
import type { Observable } from 'rxjs';
import { StompService } from './stomp.service';
import type { DiagramSnapshot, DiagramUpdatePayload } from '../../shared/models/realtime.models';

@Injectable({ providedIn: 'root' })
export class DiagramSyncService {
  private readonly stomp = inject(StompService);
  isInitializing = true;
  private isApplyingRemoteChange = false;

  remoteChanges$(policyId: string): Observable<DiagramSnapshot> {
    return this.stomp.watch(`/topic/diagram/${policyId}`).pipe(
      map((message) => JSON.parse(message.body) as DiagramSnapshot),
    );
  }

  applyRemoteChange(policyId: string, payload: DiagramUpdatePayload, applyFn: (payload: DiagramUpdatePayload) => void): void {
    this.isApplyingRemoteChange = true;
    try {
      applyFn(payload);
    } finally {
      this.isApplyingRemoteChange = false;
    }
  }

  beginInitialization(): void {
    this.isInitializing = true;
  }

  endInitialization(): void {
    this.isInitializing = false;
  }

  publishLocalChange(policyId: string, payload: DiagramUpdatePayload): void {
    if (this.isInitializing || this.isApplyingRemoteChange) {
      return;
    }

    this.stomp.publish(`/app/diagram/${policyId}/update`, JSON.stringify(payload));
  }

  disconnect(): void {
    this.stomp.disconnect();
  }
}
