import { Injectable, inject, Injector, effect, EffectRef, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { NgDiagramModelService, NgDiagramService } from 'ng-diagram';
import { firstValueFrom, Subject, takeUntil } from 'rxjs';
import { PoliciesService } from '../../policies/services/policies.service';
import { DiagramSyncService } from '../../../core/stomp/diagram-sync.service';
import { mapBackendToNgDiagram, mapNgDiagramToBackend } from '../models/diagram-mapper';
import { SwimlaneService } from '../components/canvas/swimlanes/swimlane.service';
import type { BpmnNode, BpmnEdge } from '../models/bpmn.model';
import type { DiagramUpdatePayload } from '../../../shared/models/realtime.models';

export interface BootstrapCallbacks {
  setReadOnly(value: boolean): void;
}

@Injectable()
export class NgDiagramSyncService {
  private readonly policiesService = inject(PoliciesService);
  private readonly diagramSyncService = inject(DiagramSyncService);
  private readonly modelService = inject(NgDiagramModelService);
  private readonly diagramService = inject(NgDiagramService);
  private readonly injector = inject(Injector);
  private readonly swimlanes = inject(SwimlaneService);

  readonly isReadOnly = signal<boolean>(false);
  readonly bootstrapError = signal<string | null>(null);

  private syncEffectRef: EffectRef | null = null;
  private destroy$ = new Subject<void>();

  async bootstrap(policyId: string, callbacks?: BootstrapCallbacks): Promise<void> {
    this.diagramSyncService.beginInitialization();
    this.bootstrapError.set(null);
    this.isReadOnly.set(false);

    try {
      const diagram = await firstValueFrom(this.policiesService.getDraftPolicyDiagram(policyId));
      await this.loadPayloadToNgDiagram(diagram);
      this.diagramSyncService.endInitialization();
      this.setupSync(policyId);
    } catch (reason) {
      if (reason instanceof HttpErrorResponse && reason.status === 409) {
        // Policy is already published or in a state where DRAFT doesn't exist
        try {
          const snapshot = await firstValueFrom(this.policiesService.getPolicyDiagram(policyId));
          this.isReadOnly.set(true);
          callbacks?.setReadOnly(true);
          await this.loadPayloadToNgDiagram(snapshot);
          this.diagramSyncService.endInitialization();
          return;
        } catch (e) {
          this.handleLoadError(e);
        }
      } else {
        this.handleLoadError(reason);
      }
    }
  }

  private async loadPayloadToNgDiagram(payload: DiagramUpdatePayload | null) {
    if (!payload) {
      await this.clearDiagram();
      return;
    }

    const mapped = mapBackendToNgDiagram(payload);

    const nodeIds = this.modelService.nodes().map((n) => n.id);
    const edgeIds = this.modelService.edges().map((e) => e.id);

    await this.diagramService.transaction(() => {
      this.modelService.deleteNodes(nodeIds);
      this.modelService.deleteEdges(edgeIds);
      this.modelService.addNodes(mapped.nodes);
      this.modelService.addEdges(mapped.edges);
    }, { waitForMeasurements: false });

    // Auto-layout elements if they are completely unarranged
    if (mapped.nodes.length > 0 && mapped.nodes.every(n => n.position?.x === 0 && n.position?.y === 0)) {
      setTimeout(() => this.swimlanes.runLayout(), 50); // slight delay to allow rendering before measuring
    }
  }

  private async clearDiagram() {
    const nodeIds = this.modelService.nodes().map((n) => n.id);
    const edgeIds = this.modelService.edges().map((e) => e.id);
    await this.diagramService.transaction(() => {
      this.modelService.deleteNodes(nodeIds);
      this.modelService.deleteEdges(edgeIds);
    }, { waitForMeasurements: false });
  }

  private setupSync(policyId: string) {
    if (this.syncEffectRef) {
      this.syncEffectRef.destroy();
    }

    this.syncEffectRef = effect(() => {
      const nodes = this.modelService.nodes();
      const edges = this.modelService.edges();
      if (this.diagramSyncService.isInitializing || this.isReadOnly()) return;

      const mapped = mapNgDiagramToBackend(nodes as BpmnNode[], edges as BpmnEdge[]);
      this.diagramSyncService.publishLocalChange(policyId, {
        nodes: mapped.nodes,
        edges: mapped.edges,
        isClearAll: true,
        applyChanges: true
      });
    }, { injector: this.injector });

    // Listen to remote changes
    this.diagramSyncService.remoteChanges$(policyId)
      .pipe(takeUntil(this.destroy$))
      .subscribe((snapshot) => {
        this.diagramSyncService.applyRemoteChange(policyId, snapshot, async (payload) => {
          await this.loadPayloadToNgDiagram(payload);
        });
      });
  }

  private handleLoadError(reason: unknown) {
    this.diagramSyncService.endInitialization();
    this.diagramSyncService.disconnect();

    if (reason instanceof HttpErrorResponse && reason.status === 404) {
      this.bootstrapError.set('La política solicitada no existe (404).');
    } else {
      this.bootstrapError.set('Error de conexión o de servidor al cargar la política.');
    }
  }

  disconnect() {
    this.destroy$.next();
    this.diagramSyncService.disconnect();
    if (this.syncEffectRef) {
      this.syncEffectRef.destroy();
      this.syncEffectRef = null;
    }
  }
}
