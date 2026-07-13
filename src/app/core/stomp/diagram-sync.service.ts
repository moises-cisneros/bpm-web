import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs/operators';
import type { Observable, Subscription } from 'rxjs';
import { BehaviorSubject, Subject, combineLatest, debounceTime, distinctUntilChanged, filter, map as rxMap, shareReplay } from 'rxjs';
import { StompService } from './stomp.service';
import type { DiagramSnapshot, DiagramUpdatePayload } from '../../shared/models/realtime.models';

@Injectable({ providedIn: 'root' })
export class DiagramSyncService {
  private readonly stomp = inject(StompService);
  private readonly publishDebounceMs = 500;
  private readonly clientSessionId = this.generateClientSessionId();
  isInitializing = true;
  private isApplyingRemoteChange = false;
  private readonly remoteStreams = new Map<string, Observable<DiagramSnapshot>>();
  private readonly modelReady$ = new BehaviorSubject<boolean>(false);
  private readonly outbound$ = new Subject<{ policyId: string; payload: DiagramUpdatePayload }>();
  private readonly outboundPipelineByPolicy = new Map<string, Subscription>();
  private readonly pendingPayloadByPolicy = new Map<string, DiagramUpdatePayload>();
  private readonly lastPublishedHashByPolicy = new Map<string, string>();

  getLocalDraft(policyId: string): DiagramUpdatePayload | null {
    if (typeof localStorage === 'undefined') {
      return null;
    }

    const raw = localStorage.getItem(this.localDraftKey(policyId));
    if (!raw) {
      return null;
    }

    try {
      const parsed = JSON.parse(raw) as Partial<DiagramUpdatePayload>;
      const nodes = Array.isArray(parsed.nodes) ? parsed.nodes : [];
      const edges = Array.isArray(parsed.edges) ? parsed.edges : [];
      const isClearAll = parsed.isClearAll === true;
      return { nodes, edges, isClearAll } as DiagramUpdatePayload;
    } catch {
      return null;
    }
  }

  remoteChanges$(policyId: string): Observable<DiagramSnapshot> {
    this.ensureOutboundPipeline(policyId);

    const cached = this.remoteStreams.get(policyId);
    if (cached) {
      return cached;
    }

    const stream = this.stomp.watch(`/topic/diagram/${policyId}`).pipe(
      map((message) => JSON.parse(message.body) as DiagramSnapshot),
      filter((snapshot) => {
        const incomingClientSessionId = typeof snapshot.clientSessionId === 'string'
          ? snapshot.clientSessionId
          : null;
        if (incomingClientSessionId === this.clientSessionId) {
          return false;
        }

        const incomingHash = this.hashSnapshot(snapshot);
        const lastPublishedHash = this.lastPublishedHashByPolicy.get(policyId);
        if (lastPublishedHash && incomingHash === lastPublishedHash) {
          return false;
        }

        return true;
      }),
      shareReplay({ bufferSize: 1, refCount: true }),
    );

    this.remoteStreams.set(policyId, stream);
    return stream;
  }

  async applyRemoteChange(policyId: string, payload: DiagramUpdatePayload, applyFn: (payload: DiagramUpdatePayload) => Promise<void> | void): Promise<void> {
    this.lastPublishedHashByPolicy.set(policyId, this.hashSnapshot(payload));
    this.pendingPayloadByPolicy.delete(policyId);
    this.clearLocalDraft(policyId);

    this.isApplyingRemoteChange = true;
    try {
      await applyFn(payload);
    } finally {
      this.isApplyingRemoteChange = false;
    }
  }

  beginInitialization(): void {
    this.isInitializing = true;
    this.modelReady$.next(false);
  }

  endInitialization(): void {
    this.isInitializing = false;
    this.modelReady$.next(true);
  }

  publishLocalChange(policyId: string, payload: DiagramUpdatePayload): void {
    this.persistLocalDraft(policyId, payload);

    const normalizedPayload: DiagramUpdatePayload = {
      ...payload,
      applyChanges: payload.applyChanges === true,
    };

    this.pendingPayloadByPolicy.set(policyId, normalizedPayload);

    if (this.isInitializing || this.isApplyingRemoteChange) {
      return;
    }

    const hasPersistedBaseline = this.lastPublishedHashByPolicy.has(policyId);
    const isEmptyPayload = normalizedPayload.nodes.length === 0 && normalizedPayload.edges.length === 0;
    if (!hasPersistedBaseline && isEmptyPayload && normalizedPayload.isClearAll !== true) {
      return;
    }

    if (normalizedPayload.applyChanges !== true) {
      return;
    }

    this.outbound$.next({ policyId, payload: normalizedPayload });
  }

  flushPendingChanges(policyId?: string): void {
    if (policyId) {
      this.flushPolicyUpdate(policyId);
      return;
    }

    Array.from(this.pendingPayloadByPolicy.keys()).forEach((id) => {
      this.flushPolicyUpdate(id);
    });
  }

  disconnect(): void {
    this.flushPendingChanges();
    this.outboundPipelineByPolicy.forEach((subscription) => subscription.unsubscribe());
    this.outboundPipelineByPolicy.clear();
    this.pendingPayloadByPolicy.clear();
    this.remoteStreams.clear();
    this.modelReady$.next(false);
    this.stomp.disconnect();
  }

  private ensureOutboundPipeline(policyId: string): void {
    if (this.outboundPipelineByPolicy.has(policyId)) {
      return;
    }

    const pipeline = combineLatest([
      this.outbound$.pipe(filter((event) => event.policyId === policyId), rxMap((event) => event.payload)),
      this.modelReady$,]
    ).pipe(
      filter(([_, ready]) => ready),
      rxMap(([payload]) => ({
        ...payload,
        applyChanges: payload.applyChanges === true,
        clientSessionId: this.clientSessionId,
      } as DiagramUpdatePayload)),
      filter((snapshot) => snapshot.isClearAll === true || (snapshot.nodes.length + snapshot.edges.length) > 0),
      debounceTime(this.publishDebounceMs),
      rxMap((payload) => ({ payload, hash: this.hashSnapshot(payload) })),
      distinctUntilChanged((a, b) => a.hash === b.hash),
    ).subscribe(({ payload, hash }) => {
      const lastHash = this.lastPublishedHashByPolicy.get(policyId);
      if (hash === lastHash) {
        this.pendingPayloadByPolicy.delete(policyId);
        return;
      }

      try {
        this.stomp.publish(`/app/diagram/${policyId}/update`, JSON.stringify(payload));
        this.lastPublishedHashByPolicy.set(policyId, hash);
        this.pendingPayloadByPolicy.delete(policyId);
        this.clearLocalDraft(policyId);
      } catch {
        // Se conserva pendingPayload para reintentar en la siguiente emision/flush.
      }
    });

    this.outboundPipelineByPolicy.set(policyId, pipeline);
  }

  private flushPolicyUpdate(policyId: string): void {
    const payload = this.pendingPayloadByPolicy.get(policyId);

    if (!payload) {
      return;
    }

    const payloadWithSession = {
      ...payload,
      applyChanges: true,
      clientSessionId: this.clientSessionId,
    } as DiagramUpdatePayload;
    const serialized = JSON.stringify(payloadWithSession);
    const hash = this.hashSnapshot(payloadWithSession);
    const lastHash = this.lastPublishedHashByPolicy.get(policyId);

    if (hash === lastHash) {
      this.pendingPayloadByPolicy.delete(policyId);
      return;
    }

    try {
      this.stomp.publish(`/app/diagram/${policyId}/update`, serialized);
      this.lastPublishedHashByPolicy.set(policyId, hash);
      this.pendingPayloadByPolicy.delete(policyId);
    } catch {
      // Se mantiene pending para reintento posterior.
    }
  }

  private hashSnapshot(payload: DiagramUpdatePayload): string {
    return JSON.stringify({
      nodes: payload.nodes,
      edges: payload.edges,
      applyChanges: payload.applyChanges === true,
      isClearAll: payload.isClearAll,
    });
  }

  private generateClientSessionId(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }

    return `client-${Date.now()}-${Math.floor(Math.random() * 1000000)}`;
  }

  private persistLocalDraft(policyId: string, payload: DiagramUpdatePayload): void {
    if (typeof localStorage === 'undefined') {
      return;
    }

    try {
      localStorage.setItem(this.localDraftKey(policyId), JSON.stringify(payload));
    } catch {
      // Ignorar errores de quota/storage para no interrumpir el flujo del editor.
    }
  }

  private clearLocalDraft(policyId: string): void {
    if (typeof localStorage === 'undefined') {
      return;
    }

    localStorage.removeItem(this.localDraftKey(policyId));
  }

  private localDraftKey(policyId: string): string {
    return `diagram_draft_${policyId}`;
  }
}
