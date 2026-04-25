import { Injectable, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { PoliciesService } from '../../core/api/policies.service';
import { DiagramSyncService } from '../../core/stomp/diagram-sync.service';
import { DiagramCommandService } from '../../core/api/diagram-command.service';
import type { DiagramUpdatePayload } from '../../shared/models/realtime.models';
import type { NodePropertyUpdate } from '../../shared/models/designer.models';

/**
 * Maneja operaciones de mutación del designer:
 * - guardar borrador
 * - publicar política
 * - proxy al servicio de IA
 * - propagar cambios de canvas via STOMP
 */
@Injectable()
export class DesignerActionsService {
  private readonly policiesService = inject(PoliciesService);
  private readonly sync = inject(DiagramSyncService);
  private readonly commandService = inject(DiagramCommandService);

  readonly savingDraft = signal(false);
  readonly publishing = signal(false);
  readonly publishErrors = signal<string[]>([]);
  readonly successToast = signal<string | null>(null);
  readonly aiLoading = signal(false);
  readonly aiError = signal<string | null>(null);
  readonly aiExplanation = signal<string | null>(null);

  publishLocalChange(policyId: string, payload: DiagramUpdatePayload): void {
    this.sync.publishLocalChange(policyId, payload);
  }

  async saveDraft(
    policyId: string,
    callbacks: {
      isReadOnly(): boolean;
      isPublishing(): boolean;
      applyExternalChanges(p: unknown): void;
      setReadOnly(v: boolean): void;
    },
  ): Promise<void> {
    if (this.savingDraft() || callbacks.isPublishing() || callbacks.isReadOnly()) {
      return;
    }

    this.savingDraft.set(true);
    try {
      this.sync.flushPendingChanges(policyId);
      const refreshed = await firstValueFrom(this.policiesService.getDraftPolicyDiagram(policyId));
      this.sync.applyRemoteChange(policyId, refreshed, (p) => callbacks.applyExternalChanges(p));
      this.showToast('Borrador guardado correctamente.', 2500);
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 409) {
        callbacks.setReadOnly(true);
        this.publishErrors.set(['La política ya no está en estado DRAFT. El editor pasó a solo lectura.']);
      } else {
        this.publishErrors.set([this.extractGenericError(error)]);
      }
    } finally {
      this.savingDraft.set(false);
    }
  }

  async publishPolicy(
    policyId: string,
    callbacks: { isReadOnly(): boolean; setReadOnly(v: boolean): void },
  ): Promise<void> {
    if (this.publishing() || callbacks.isReadOnly()) {
      return;
    }

    this.publishing.set(true);
    this.publishErrors.set([]);
    try {
      await firstValueFrom(this.policiesService.publishPolicy(policyId));
      callbacks.setReadOnly(true);
      this.showToast('Política publicada correctamente. El editor quedó en modo solo lectura.', 3500);
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 400) {
        this.publishErrors.set(this.extractPublishErrors(error.error));
      } else {
        this.publishErrors.set([this.extractGenericError(error)]);
      }
    } finally {
      this.publishing.set(false);
    }
  }

  async requestAiCommands(
    prompt: string,
    policyId: string,
    applyCommands: (commands: unknown[]) => void,
  ): Promise<void> {
    this.aiError.set(null);
    this.aiLoading.set(true);
    try {
      const response = await firstValueFrom(
        this.commandService.requestCommands({ prompt, policyId }),
      );
      this.aiExplanation.set(response.explanation ?? null);
      applyCommands(response.commands ?? []);
    } catch (error) {
      if (error instanceof HttpErrorResponse) {
        const detail =
          error.error && typeof error.error === 'object' && 'detail' in error.error
            ? String((error.error as { detail?: unknown }).detail ?? '')
            : '';
        this.aiError.set(`HTTP ${error.status}: ${detail || error.message}`);
      } else {
        this.aiError.set('No fue posible generar comandos con IA.');
      }
    } finally {
      this.aiLoading.set(false);
    }
  }

  applyNodeProperty(
    policyId: string,
    update: NodePropertyUpdate,
    callbacks: { applyOnCanvas(): void; publishSnapshot(): void; clearSelection(): void },
  ): void {
    callbacks.applyOnCanvas();
    callbacks.publishSnapshot();
    this.sync.flushPendingChanges(policyId);
    callbacks.clearSelection();
    this.showToast('Cambios aplicados y sincronizados en tiempo real.', 2000);
  }

  closePublishErrors(): void {
    this.publishErrors.set([]);
  }

  private showToast(message: string, ms: number): void {
    this.successToast.set(message);
    setTimeout(() => this.successToast.set(null), ms);
  }

  private extractPublishErrors(payload: unknown): string[] {
    if (!payload || typeof payload !== 'object') {
      return ['La política no pudo publicarse por errores de validación.'];
    }
    const candidate = payload as { detail?: unknown; errors?: unknown; fields?: unknown };
    if (Array.isArray(candidate.errors)) {
      return candidate.errors.map((e) => String(e));
    }
    if (candidate.fields && typeof candidate.fields === 'object') {
      return Object.entries(candidate.fields as Record<string, unknown>).map(
        ([field, message]) => `${field}: ${String(message)}`,
      );
    }
    if (typeof candidate.detail === 'string' && candidate.detail.trim()) {
      return [candidate.detail];
    }
    return ['La política no pudo publicarse por errores de validación.'];
  }

  private extractGenericError(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const detail =
        error.error && typeof error.error === 'object' && 'detail' in error.error
          ? String((error.error as { detail?: unknown }).detail ?? '')
          : '';
      return detail || `HTTP ${error.status}: ${error.message}`;
    }
    return 'No fue posible publicar la política en este momento.';
  }
}
