import { Injectable, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DepartmentsService } from '../../features/departments/services/departments.service';
import { PoliciesService } from '../policies/services/policies.service';
import { DiagramSyncService } from '../../core/stomp/diagram-sync.service';
import type { Department } from '../../features/departments/models/department.model';
import type { DiagramSnapshot, DiagramUpdatePayload } from '../../shared/models/realtime.models';

export interface BootstrapCallbacks {
  applyExternalChanges(payload: DiagramUpdatePayload): void;
  setReadOnly(value: boolean): void;
}

/**
 * Encapsula el arranque del designer: carga de departamentos + diagrama,
 * fallback de solo-lectura para políticas ya publicadas, y suscripción STOMP.
 */
@Injectable()
export class DesignerBootstrapService {
  private readonly departmentsService = inject(DepartmentsService);
  private readonly policiesService = inject(PoliciesService);
  private readonly sync = inject(DiagramSyncService);

  /** Signals de UI compartidas con el componente host. */
  readonly departments = signal<Department[]>([]);
  readonly departmentsLoading = signal(false);
  readonly departmentsError = signal<string | null>(null);
  readonly canvasBootReady = signal(false);
  readonly isReadOnly = signal(false);
  readonly bootstrapError = signal<string | null>(null);

  private bootstrapVersion = 0;
  private destroyRef!: DestroyRef;

  init(destroyRef: DestroyRef): void {
    this.destroyRef = destroyRef;
  }

  async run(policyId: string, callbacks: BootstrapCallbacks): Promise<void> {
    const token = ++this.bootstrapVersion;

    this.departmentsLoading.set(true);
    this.departmentsError.set(null);
    this.bootstrapError.set(null);
    this.sync.beginInitialization();

    const [departmentsResult, diagramResult] = await Promise.allSettled([
      firstValueFrom(this.departmentsService.getDepartments()),
      firstValueFrom(this.policiesService.getDraftPolicyDiagram(policyId)),
    ]);

    if (token !== this.bootstrapVersion) {
      return; // obsoleted by a newer run
    }

    if (departmentsResult.status === 'fulfilled') {
      this.departments.set(departmentsResult.value);
      this.departmentsError.set(null);
    } else {
      this.departmentsError.set(
        this.describe(departmentsResult.reason, 'No se pudieron cargar departamentos.'),
      );
    }

    if (diagramResult.status !== 'fulfilled') {
      const reason = diagramResult.reason;

      if (reason instanceof HttpErrorResponse && reason.status === 409) {
        // Already published — load the published read-only snapshot.
        try {
          const snapshot = await firstValueFrom(this.policiesService.getPolicyDiagram(policyId));
          if (token !== this.bootstrapVersion) {
            return;
          }
          this.isReadOnly.set(true);
          this.canvasBootReady.set(true);
          this.departmentsLoading.set(false);
          this.sync.applyRemoteChange(policyId, snapshot, (p) => callbacks.applyExternalChanges(p));
          callbacks.setReadOnly(true);
          this.sync.endInitialization();
          return;
        } catch {
          // fall through to generic error path
        }
      }

      this.canvasBootReady.set(false);
      this.departmentsLoading.set(false);
      this.sync.endInitialization();
      this.sync.disconnect();

      if (reason instanceof HttpErrorResponse && reason.status === 404) {
        this.bootstrapError.set(
          'La política solicitada no existe (404). Crea una nueva política o usa un ID válido.',
        );
      } else {
        this.bootstrapError.set(
          this.describe(reason, 'No se pudo cargar el diagrama; se abortó la sincronización.'),
        );
      }
      return;
    }

    // Happy path
    this.canvasBootReady.set(true);
    this.sync.applyRemoteChange(policyId, diagramResult.value, (p) =>
      callbacks.applyExternalChanges(p),
    );
    this.departmentsLoading.set(false);
    this.sync.endInitialization();

    this.sync
      .remoteChanges$(policyId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((payload: DiagramSnapshot) => {
        this.sync.applyRemoteChange(policyId, payload, (p) => callbacks.applyExternalChanges(p));
      });
  }

  reset(): void {
    this.bootstrapVersion++;
    this.canvasBootReady.set(false);
    this.bootstrapError.set(null);
  }

  private describe(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse) {
      const detail =
        error.error && typeof error.error === 'object' && 'detail' in error.error
          ? String((error.error as { detail?: unknown }).detail ?? '')
          : '';
      return detail || `HTTP ${error.status}: ${fallback}`;
    }
    return fallback;
  }
}
