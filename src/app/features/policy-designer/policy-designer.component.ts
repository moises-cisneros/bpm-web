import { AfterViewInit, ChangeDetectionStrategy, Component, DestroyRef, HostListener, OnDestroy, OnInit, ViewChild, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '../../core/auth/auth.service';
import { DiagramSyncService } from '../../core/stomp/diagram-sync.service';
import type { DiagramSnapshot, DiagramUpdatePayload } from '../../shared/models/realtime.models';
import { DiagramCommandService } from '../../core/api/diagram-command.service';
import { DepartmentsService } from '../../core/api/departments.service';
import { PoliciesService } from '../../core/api/policies.service';
import { CanvasComponent } from './canvas/canvas.component';
import type { Department } from '../../shared/models/department.models';
import type { NodePropertyUpdate, SelectedNodeInfo } from '../../shared/models/designer.models';
import { PaletteSidebarComponent } from './palette-sidebar.component';
import { PropertySidebarComponent } from './property-sidebar.component';
import { AiChatComponent } from './ai-chat/ai-chat.component';
import { EditorToolbarComponent } from './editor-toolbar.component';

@Component({
  standalone: true,
  selector: 'app-policy-designer',
  imports: [CommonModule, CanvasComponent, PaletteSidebarComponent, PropertySidebarComponent, AiChatComponent, EditorToolbarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="designer-page">
      <app-editor-toolbar
        [policyId]="policyId()"
        [saving]="savingDraft()"
        [publishing]="publishing()"
        [isReadOnly]="isReadOnly()"
        (saveRequested)="saveDraft()"
        (publishRequested)="publishPolicy()"
        (logoutRequested)="logout()"
      ></app-editor-toolbar>

      <section class="layout">
        <app-palette-sidebar
          [departments]="departments()"
          [loading]="departmentsLoading()"
          [error]="departmentsError()"
        ></app-palette-sidebar>

        <section class="canvas-column">
          <app-canvas
            [bootReady]="canvasBootReady()"
            [readOnly]="isReadOnly()"
            (localChange)="onLocalCanvasChange($event)"
            (selectedNodeChange)="onSelectedNodeChange($event)"
          ></app-canvas>

          <section class="chat-strip">
            <app-ai-chat
              [busy]="aiLoading()"
              [error]="aiError()"
              [explanation]="aiExplanation()"
              (promptRequested)="onAiPrompt($event)"
            ></app-ai-chat>
          </section>
        </section>

        <app-property-sidebar
          [selectedNode]="selectedNode()"
          [departments]="departments()"
          (propertyUpdated)="onNodePropertyUpdated($event)"
        ></app-property-sidebar>
      </section>

      <section class="mobile-chat">
        <app-ai-chat
          [busy]="aiLoading()"
          [error]="aiError()"
          [explanation]="aiExplanation()"
          (promptRequested)="onAiPrompt($event)"
        ></app-ai-chat>
      </section>

      <section class="toast" *ngIf="successToast()">{{ successToast() }}</section>

      <div class="errors-backdrop" *ngIf="publishErrors().length > 0" (click)="closePublishErrors()"></div>
      <section class="publish-errors" *ngIf="publishErrors().length > 0" role="dialog" aria-modal="true">
        <h2>Errores de validación del grafo</h2>
        <p>Corrige estos problemas antes de publicar la política.</p>

        <ul>
          <li *ngFor="let error of publishErrors()">{{ error }}</li>
        </ul>

        <button type="button" class="ghost" (click)="closePublishErrors()">Cerrar</button>
      </section>
    </main>
  `,
  styles: [
    `
      .designer-page { height: 100dvh; padding: 18px; background: var(--surface); font-family: Inter, sans-serif; display: flex; flex-direction: column; gap: 12px; overflow: hidden; }
      .layout { flex: 1; min-height: 0; display: grid; grid-template-columns: 250px minmax(0, 1fr) 300px; gap: 0; background: var(--surface); overflow: hidden; }
      .canvas-column { min-width: 0; min-height: 0; background: var(--surface); padding: 12px 14px; display: flex; flex-direction: column; gap: 10px; overflow: hidden; }
      app-canvas { display: block; flex: 1; min-height: 0; }
      .chat-strip { display: none; }
      .mobile-chat { display: none; }
      .ghost { color: var(--primary); text-decoration: none; padding: 8px 12px; border-radius: 8px; border: none; background: var(--surface-container-high); }

      .toast { position: fixed; right: 20px; bottom: 20px; background: #0c8f5b; color: #ffffff; padding: 10px 14px; border-radius: 10px; box-shadow: 0 8px 20px rgba(12, 143, 91, 0.28); z-index: 8; }
      .errors-backdrop { position: fixed; inset: 0; background: color-mix(in srgb, var(--on-surface) 32%, transparent); z-index: 8; }
      .publish-errors { position: fixed; left: 50%; bottom: 0; transform: translateX(-50%); width: min(94vw, 760px); max-height: min(70vh, 560px); background: var(--surface-container-lowest); border-radius: 16px 16px 0 0; padding: 18px; overflow: auto; z-index: 9; display: flex; flex-direction: column; gap: 12px; }
      .publish-errors h2 { margin: 0; font-family: Manrope, sans-serif; color: var(--on-surface); }
      .publish-errors p { margin: 0; color: var(--on-surface-variant); }
      .publish-errors ul { margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 8px; color: var(--on-surface); }

      @media (max-width: 1200px) {
        .layout { grid-template-columns: 250px minmax(0, 1fr); }
        app-property-sidebar { display: none; }
        .chat-strip { display: block; }
      }

      @media (max-width: 900px) {
        .layout { grid-template-columns: 1fr; }
        app-palette-sidebar { width: auto; }
        .mobile-chat { display: block; }
        .chat-strip { display: none; }
      }
    `,
  ],
})
export class PolicyDesignerComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild(CanvasComponent) private readonly canvas?: CanvasComponent;

  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly sync = inject(DiagramSyncService);
  private readonly commandService = inject(DiagramCommandService);
  private readonly departmentsService = inject(DepartmentsService);
  private readonly policiesService = inject(PoliciesService);
  private readonly destroyRef = inject(DestroyRef);

  readonly policyId = signal(this.route.snapshot.params['id'] ?? '');
  readonly departments = signal<Department[]>([]);
  readonly departmentsLoading = signal(false);
  readonly departmentsError = signal<string | null>(null);
  readonly selectedNode = signal<SelectedNodeInfo | null>(null);
  readonly aiLoading = signal(false);
  readonly aiError = signal<string | null>(null);
  readonly aiExplanation = signal<string | null>(null);
  readonly savingDraft = signal(false);
  readonly publishing = signal(false);
  readonly publishErrors = signal<string[]>([]);
  readonly successToast = signal<string | null>(null);
  readonly isReadOnly = signal(false);
  readonly canvasBootReady = signal(false);
  private viewReady = false;
  private bootstrapVersion = 0;

  ngOnInit(): void {
    this.route.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const nextPolicyId = params.get('id') ?? '';
        if (nextPolicyId === this.policyId()) {
          return;
        }

        this.policyId.set(nextPolicyId);
        this.selectedNode.set(null);
        this.aiError.set(null);
        this.publishErrors.set([]);
        this.canvasBootReady.set(false);
        this.sync.flushPendingChanges();
        this.sync.disconnect();

        if (!this.viewReady || !nextPolicyId) {
          return;
        }

        this.sync.beginInitialization();
        this.departmentsLoading.set(true);
        this.departmentsError.set(null);
        const currentBootstrap = ++this.bootstrapVersion;
        void this.bootstrapDesignerData(nextPolicyId, currentBootstrap);
      });
  }

  ngAfterViewInit(): void {
    this.viewReady = true;
    const policyId = this.policyId();
    if (!policyId) {
      return;
    }

    this.sync.beginInitialization();
    this.departmentsLoading.set(true);
    this.departmentsError.set(null);

    const currentBootstrap = ++this.bootstrapVersion;
    void this.bootstrapDesignerData(policyId, currentBootstrap);
  }

  ngOnDestroy(): void {
    this.sync.flushPendingChanges(this.policyId());
    this.sync.disconnect();
  }

  @HostListener('window:beforeunload')
  onBeforeUnload(): void {
    this.sync.flushPendingChanges(this.policyId());
  }

  onLocalCanvasChange(payload: DiagramUpdatePayload): void {
    if (this.isReadOnly()) {
      return;
    }

    this.sync.publishLocalChange(this.policyId(), payload);
  }

  onSelectedNodeChange(node: SelectedNodeInfo | null): void {
    this.selectedNode.set(node);
  }

  onNodePropertyUpdated(update: NodePropertyUpdate): void {
    this.canvas?.requestApplyChangesOnNextLocalChange();
    this.canvas?.updateNodeProperties(update);
    // Force immediate propagation to STOMP subscribers even if GoJS doesn't emit a ModelChanged event.
    this.canvas?.publishCurrentSnapshot();
    this.sync.flushPendingChanges(this.policyId());
    // UX: close the property panel by clearing selection and show feedback.
    this.canvas?.clearSelection();
    this.successToast.set('Cambios aplicados y sincronizados en tiempo real.');
    setTimeout(() => this.successToast.set(null), 2000);

    const current = this.selectedNode();
    if (current && current.id === update.id) {
      this.selectedNode.set({
        ...current,
        label: update.label ?? current.label,
        departmentName: update.departmentName ?? current.departmentName,
        departmentId: update.departmentId ?? current.departmentId,
        actionType: update.actionType ?? current.actionType,
        conditions: Array.isArray(update.conditions) ? update.conditions : current.conditions,
        decisionType: update.decisionType ?? current.decisionType,
        loopCount: typeof update.loopCount === 'number' ? update.loopCount : current.loopCount,
        formSchema: Array.isArray(update.formSchema) ? update.formSchema : current.formSchema,
      });
    }
  }

  async saveDraft(): Promise<void> {
    if (this.savingDraft() || this.publishing() || this.isReadOnly()) {
      return;
    }

    this.savingDraft.set(true);

    try {
      this.sync.flushPendingChanges(this.policyId());
      const refreshedDraft = await firstValueFrom(this.policiesService.getDraftPolicyDiagram(this.policyId()));

      this.sync.applyRemoteChange(this.policyId(), refreshedDraft, (remotePayload) => {
        this.canvas?.applyExternalChanges(remotePayload);
      });

      this.successToast.set('Borrador guardado correctamente.');
      setTimeout(() => this.successToast.set(null), 2500);
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 409) {
        this.isReadOnly.set(true);
        this.canvas?.setReadOnly(true);
        this.publishErrors.set(['La política ya no está en estado DRAFT. El editor pasó a solo lectura.']);
      } else {
        this.publishErrors.set([this.extractGenericError(error)]);
      }
    } finally {
      this.savingDraft.set(false);
    }
  }

  async onAiPrompt(prompt: string): Promise<void> {
    if (!this.canvas) {
      this.aiError.set('El lienzo aun no esta listo para recibir comandos.');
      return;
    }

    this.aiError.set(null);
    this.aiLoading.set(true);

    try {
      const response = await firstValueFrom(this.commandService.requestCommands({
        prompt,
        policyId: this.policyId(),
      }));

      this.aiExplanation.set(response.explanation ?? null);
      this.canvas.applyDiagramCommands(response.commands ?? []);
    } catch (error) {
      if (error instanceof HttpErrorResponse) {
        const detail = (error.error && typeof error.error === 'object' && 'detail' in error.error)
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

  logout(): void {
    this.auth.logout();
  }

  closePublishErrors(): void {
    this.publishErrors.set([]);
  }

  async publishPolicy(): Promise<void> {
    if (this.publishing() || this.isReadOnly()) {
      return;
    }

    this.publishing.set(true);
    this.publishErrors.set([]);

    try {
      await firstValueFrom(this.policiesService.publishPolicy(this.policyId()));
      this.isReadOnly.set(true);
      this.canvas?.setReadOnly(true);
      this.successToast.set('Política publicada correctamente. El editor quedó en modo solo lectura.');
      setTimeout(() => this.successToast.set(null), 3500);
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

  private async bootstrapDesignerData(policyId: string, bootstrapToken: number): Promise<void> {
    const [departmentsResult, diagramResult] = await Promise.allSettled([
      firstValueFrom(this.departmentsService.getDepartments()),
      firstValueFrom(this.policiesService.getDraftPolicyDiagram(policyId)),
    ]);

    if (bootstrapToken !== this.bootstrapVersion || policyId !== this.policyId()) {
      return;
    }

    if (departmentsResult.status === 'fulfilled') {
      this.departments.set(departmentsResult.value);
      this.departmentsError.set(null);
    } else {
      this.departmentsError.set(this.describeError(departmentsResult.reason, 'No se pudieron cargar departamentos.'));
    }

    if (diagramResult.status !== 'fulfilled') {
      const reason = diagramResult.reason;
      if (reason instanceof HttpErrorResponse && reason.status === 409) {
        try {
          const readOnlyPayload = await firstValueFrom(this.policiesService.getPolicyDiagram(policyId));

          if (bootstrapToken !== this.bootstrapVersion || policyId !== this.policyId()) {
            return;
          }

          this.isReadOnly.set(true);
          this.canvasBootReady.set(true);
          this.sync.applyRemoteChange(policyId, readOnlyPayload, (remotePayload) => {
            this.canvas?.applyExternalChanges(remotePayload);
          });
          this.canvas?.setReadOnly(true);
          this.departmentsLoading.set(false);
          this.sync.endInitialization();
          return;
        } catch {
          // Continua con flujo de error general si falla el fallback.
        }
      }

      this.canvasBootReady.set(false);
      this.departmentsLoading.set(false);
      this.sync.endInitialization();
      this.sync.disconnect();

      const baseError = this.describeError(
        reason,
        'No se pudo cargar el diagrama inicial; se aborta la sincronizacion en tiempo real para evitar estado inconsistente.',
      );

      if (reason instanceof HttpErrorResponse && reason.status === 404) {
        this.aiError.set('La politica solicitada no existe (404). Debes crear una nueva politica o usar un ID valido antes de iniciar colaboracion.');
      } else {
        this.aiError.set(baseError);
      }
      return;
    }

    this.canvasBootReady.set(true);
    this.sync.applyRemoteChange(policyId, diagramResult.value, (remotePayload) => {
      this.canvas?.applyExternalChanges(remotePayload);
    });

    this.departmentsLoading.set(false);

    this.sync.endInitialization();

    this.sync.remoteChanges$(policyId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((payload: DiagramSnapshot) => {
        this.sync.applyRemoteChange(policyId, payload, (remotePayload) => {
          this.canvas?.applyExternalChanges(remotePayload);
        });
      });
  }

  private describeError(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse) {
      const detail = (error.error && typeof error.error === 'object' && 'detail' in error.error)
        ? String((error.error as { detail?: unknown }).detail ?? '')
        : '';

      return detail || `HTTP ${error.status}: ${fallback}`;
    }

    return fallback;
  }

  private extractPublishErrors(payload: unknown): string[] {
    if (!payload || typeof payload !== 'object') {
      return ['La política no pudo publicarse por errores de validación.'];
    }

    const candidate = payload as { detail?: unknown; errors?: unknown; fields?: unknown };
    if (Array.isArray(candidate.errors)) {
      return candidate.errors.map((entry) => String(entry));
    }

    if (candidate.fields && typeof candidate.fields === 'object') {
      return Object.entries(candidate.fields as Record<string, unknown>).map(([field, message]) => `${field}: ${String(message)}`);
    }

    if (typeof candidate.detail === 'string' && candidate.detail.trim()) {
      return [candidate.detail];
    }

    return ['La política no pudo publicarse por errores de validación.'];
  }

  private extractGenericError(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const detail = (error.error && typeof error.error === 'object' && 'detail' in error.error)
        ? String((error.error as { detail?: unknown }).detail ?? '')
        : '';

      return detail || `HTTP ${error.status}: ${error.message}`;
    }

    return 'No fue posible publicar la política en este momento.';
  }

}
