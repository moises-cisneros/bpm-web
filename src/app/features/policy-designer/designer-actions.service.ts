import { Injectable, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { PoliciesService } from '../../core/api/policies.service';
import { DiagramSyncService } from '../../core/stomp/diagram-sync.service';
import { DiagramCommandService } from '../../core/api/diagram-command.service';
import type { DiagramUpdatePayload } from '../../shared/models/realtime.models';
import type { NodePropertyUpdate } from '../../shared/models/designer.models';
import type { PolicyPublishRequest } from '../../shared/models/sla.models';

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
  /** IDs de nodos con errores de validación — para resaltarlos en el canvas GoJS. */
  readonly publishInvalidNodeIds = signal<string[]>([]);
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
    payload: PolicyPublishRequest,
    callbacks: { isReadOnly(): boolean; setReadOnly(v: boolean): void },
  ): Promise<void> {
    if (this.publishing() || callbacks.isReadOnly()) {
      return;
    }

    this.publishing.set(true);
    this.publishErrors.set([]);
    this.publishInvalidNodeIds.set([]);
    try {
      await firstValueFrom(this.policiesService.publishPolicy(policyId, payload));
      // Marca el editor como solo lectura
      callbacks.setReadOnly(true);
      // CRÍTICO: desconectar el WebSocket de edición inmediatamente tras el 200 OK.
      // Cualquier evento residual de GoJS (ModelChanged) enviaría un update STOMP
      // que el backend rechazaría con PolicyNotEditableException para políticas PUBLISHED.
      this.sync.disconnect();
      this.showToast('Política publicada correctamente. El editor quedó en modo solo lectura.', 3500);
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 400) {
        this.publishErrors.set(this.extractPublishErrors(error.error));
        // Capturar IDs de nodos problemáticos para resaltarlos en el canvas.
        const invalidIds = this.extractInvalidNodeIds(error.error);
        if (invalidIds.length > 0) {
          this.publishInvalidNodeIds.set(invalidIds);
        }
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
    this.publishInvalidNodeIds.set([]);
  }

  private showToast(message: string, ms: number): void {
    this.successToast.set(message);
    setTimeout(() => this.successToast.set(null), ms);
  }

  private extractPublishErrors(payload: unknown): string[] {
    const fallback = 'La política no pudo publicarse porque el flujo tiene validaciones pendientes.';
    if (!payload || typeof payload !== 'object') {
      return [fallback];
    }
    const candidate = payload as { detail?: unknown; errors?: unknown; fields?: unknown };
    if (Array.isArray(candidate.errors)) {
      return this.normalizeUserMessages(candidate.errors.map((e) => String(e)), fallback);
    }
    if (candidate.fields && typeof candidate.fields === 'object') {
      const fieldMessages = Object.values(candidate.fields as Record<string, unknown>).map((message) =>
        String(message),
      );
      return this.normalizeUserMessages(fieldMessages, fallback);
    }
    if (typeof candidate.detail === 'string' && candidate.detail.trim()) {
      return this.normalizeUserMessages([candidate.detail], fallback);
    }
    return [fallback];
  }

  /**
   * Extrae la lista de IDs de nodos problemáticos del ProblemDetail del backend.
   * El campo `invalidNodeIds` es inyectado por GlobalExceptionHandler cuando
   * PolicyGraphValidationException detecta nodos con errores de conectividad.
   */
  private extractInvalidNodeIds(payload: unknown): string[] {
    if (!payload || typeof payload !== 'object') {
      return [];
    }
    const candidate = payload as { invalidNodeIds?: unknown };
    if (Array.isArray(candidate.invalidNodeIds)) {
      return candidate.invalidNodeIds
        .map((id) => String(id).trim())
        .filter((id) => id.length > 0);
    }
    return [];
  }

  private normalizeUserMessages(messages: string[], fallback: string): string[] {
    const normalized = messages
      .map((message) => this.toUserFriendlyMessage(message))
      .map((message) => message.trim())
      .filter((message) => message.length > 0);

    const uniqueMessages = [...new Set(normalized)];
    return uniqueMessages.length > 0 ? uniqueMessages : [fallback];
  }

  private toUserFriendlyMessage(message: string): string {
    const raw = String(message ?? '').trim();
    if (!raw) {
      return '';
    }

    // 1. START sin salida
    if (
      /(start|inicio)/i.test(raw) &&
      /(out-degree|out degree|sin salida|no.*sal)/i.test(raw)
    ) {
      return 'El proceso debe tener una flecha que salga desde el nodo Inicio.';
    }

    // 2. END con ninguna salida pero sí entradas — mensaje genérico de grado del END
    if (
      /(end|fin)\b/i.test(raw) &&
      /(out-degree=0|ninguna salida|no.*sal|sin salida)/i.test(raw)
    ) {
      return 'El paso de Fin no puede tener salidas. Solo puede recibir conexiones entrantes.';
    }

    // 2b. END sin entradas (al menos una entrada requerida)
    if (
      /(end|fin)\b/i.test(raw) &&
      /(al menos una entrada|in.*<.*1|in-degree.*0)/i.test(raw)
    ) {
      return 'El paso de Fin debe recibir al menos una conexión entrante.';
    }

    // 3. END sin entrada / START sin salida (genérico degree en terminadores)
    if (
      /(nodo|node)\s+end/i.test(raw) &&
      /(in-degree|out-degree|in degree|out degree)/i.test(raw)
    ) {
      return 'El flujo debe terminar correctamente: el paso de Fin debe tener una sola entrada y no debe tener salidas.';
    }

    // 4. Nodos aislados / no conectados
    if (/(isolated|aislado|not connected|desconectado|sin conexión|unreachable)/i.test(raw)) {
      return 'Hay pasos en el diagrama que no están conectados al flujo principal. Conéctalos con flechas.';
    }

    // 5. Bucle sin loopCount configurado
    if (/(loopcount|loop.*null|loop.*sin|ciclo.*sin|repeticion|repetición)/i.test(raw)) {
      return 'Falta definir la cantidad de repeticiones para el bucle. Edita el nodo de ciclo y especifica un valor.';
    }

    // 6. ACTION sin formSchema / FORM sin campos
    if (
      /(action.*formschema|form.*campo|formschema.*vac|schema.*empty|sin.*campo|accion.*sin)/i.test(raw)
    ) {
      return 'Un paso de acción no tiene campos configurados. Abre su configuración y añade al menos un campo.';
    }

    // 7. DECISION sin etiquetas SI/NO
    if (
      /(decision|conditional|condicional)/i.test(raw) &&
      /(si|no|label|etiqueta|condition|salida)/i.test(raw)
    ) {
      return 'El nodo de decisión debe tener exactamente dos salidas etiquetadas SI y NO.';
    }

    // 8. Cualquier mención de in-degree / out-degree restante
    if (/(in-degree|out-degree|in degree|out degree)/i.test(raw)) {
      return 'Hay conexiones del flujo que no son válidas. Revisa cómo entran y salen las flechas de cada paso.';
    }

    // 9. UUID o referencia técnica a nodo
    if (
      /(nodo|node)/i.test(raw) ||
      /[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/i.test(raw)
    ) {
      return 'Hay un problema en la estructura del flujo. Revisa las conexiones entre pasos y vuelve a intentar.';
    }

    // Eliminar UUIDs residuales del mensaje antes de mostrarlo
    return raw
      .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/gi, '[nodo]')
      .replace(/\s{2,}/g, ' ');
  }


  private extractGenericError(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 409) {
        return 'La política ya no está disponible para edición. Recarga la información e inténtalo de nuevo.';
      }
      const detail =
        error.error && typeof error.error === 'object' && 'detail' in error.error
          ? String((error.error as { detail?: unknown }).detail ?? '')
          : '';
      if (detail.trim()) {
        return this.toUserFriendlyMessage(detail);
      }
      return 'No fue posible completar la operación en este momento. Intenta nuevamente en unos segundos.';
    }
    return 'No fue posible completar la operación en este momento. Intenta nuevamente en unos segundos.';
  }
}
