import { Injectable, inject } from '@angular/core';
import { map, type Observable } from 'rxjs';
import { StompService } from '../../../../core/stomp/stomp.service';
import type { DiagramUpdatePayload } from '../../../../shared/models/realtime.models';

export interface DiagramEvent extends DiagramUpdatePayload {
  eventType?: 'UPDATE' | 'PRESENCE' | string;
  userId?: string;
  userName?: string;
  sessionId?: string;
}

export interface CollaboratorPresence {
  userId: string;
  userName: string;
  color: string;
}

@Injectable({ providedIn: 'root' })
export class DiagramWsService {
  private readonly stomp = inject(StompService);
  private readonly presenceColors = ['#1A73E8', '#137333', '#B06000', '#C5221F', '#475569'];

  onDiagramChanges(policyId: string): Observable<DiagramEvent> {
    return this.stomp.watch(`/topic/policy/${policyId}`).pipe(
      map((message) => JSON.parse(message.body) as DiagramEvent),
    );
  }

  onPresenceChanges(policyId: string): Observable<CollaboratorPresence[]> {
    return this.stomp.watch(`/topic/policy/${policyId}/presence`).pipe(
      map((message) => {
        const parsed = JSON.parse(message.body) as { collaborators?: CollaboratorPresence[] };
        return Array.isArray(parsed.collaborators) ? parsed.collaborators : [];
      }),
    );
  }

  publishDiagramEvent(policyId: string, event: DiagramEvent): void {
    this.stomp.publish(`/app/diagram/${policyId}`, JSON.stringify(event));
  }

  publishPresence(policyId: string, userId: string, userName: string): void {
    this.stomp.publish(`/app/diagram/${policyId}/presence`, JSON.stringify({ userId, userName }));
  }

  assignPresenceColor(index: number): string {
    return this.presenceColors[index % this.presenceColors.length];
  }
}
