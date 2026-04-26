import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  HostListener,
  OnDestroy,
  OnInit,
  ViewChild,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '../../core/auth/auth.service';
import { DiagramSyncService } from '../../core/stomp/diagram-sync.service';
import { CanvasComponent } from './canvas/canvas.component';
import { PaletteSidebarComponent } from './palette-sidebar.component';
import { PropertySidebarComponent } from './property-sidebar.component';
import { AiChatComponent } from './ai-chat/ai-chat.component';
import { EditorToolbarComponent } from './editor-toolbar.component';
import { DesignerBootstrapService } from './designer-bootstrap.service';
import { DesignerActionsService } from './designer-actions.service';
import type { DiagramUpdatePayload } from '../../shared/models/realtime.models';
import type { NodePropertyUpdate, SelectedNodeInfo } from '../../shared/models/designer.models';

@Component({
  standalone: true,
  selector: 'app-policy-designer',
  imports: [
    CommonModule,
    CanvasComponent,
    PaletteSidebarComponent,
    PropertySidebarComponent,
    AiChatComponent,
    EditorToolbarComponent,
  ],
  providers: [DesignerBootstrapService, DesignerActionsService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="designer-page">
      <app-editor-toolbar
        [policyId]="policyId()"
        [saving]="actions.savingDraft()"
        [publishing]="actions.publishing()"
        [isReadOnly]="bootstrap.isReadOnly()"
        (saveRequested)="saveDraft()"
        (publishRequested)="publishPolicy()"
        (logoutRequested)="logout()"
      ></app-editor-toolbar>

      <section class="layout">
        <app-palette-sidebar
          [departments]="bootstrap.departments()"
          [loading]="bootstrap.departmentsLoading()"
          [error]="bootstrap.departmentsError()"
        ></app-palette-sidebar>

        <section class="canvas-column">
          <app-canvas
            [bootReady]="bootstrap.canvasBootReady()"
            [readOnly]="bootstrap.isReadOnly()"
            (localChange)="onLocalCanvasChange($event)"
            (selectedNodeChange)="onSelectedNodeChange($event)"
          ></app-canvas>

          <section class="chat-strip">
            <app-ai-chat
              [busy]="actions.aiLoading()"
              [error]="actions.aiError()"
              [explanation]="actions.aiExplanation()"
              (promptRequested)="onAiPrompt($event)"
            ></app-ai-chat>
          </section>
        </section>

        <app-property-sidebar
          [selectedNode]="selectedNode()"
          [departments]="bootstrap.departments()"
          (propertyUpdated)="onNodePropertyUpdated($event)"
        ></app-property-sidebar>
      </section>

      <section class="mobile-chat">
        <app-ai-chat
          [busy]="actions.aiLoading()"
          [error]="actions.aiError()"
          [explanation]="actions.aiExplanation()"
          (promptRequested)="onAiPrompt($event)"
        ></app-ai-chat>
      </section>

      <section class="toast" *ngIf="actions.successToast()">{{ actions.successToast() }}</section>

      <div class="errors-backdrop" *ngIf="actions.publishErrors().length > 0" (click)="actions.closePublishErrors()"></div>
      <section class="publish-errors" *ngIf="actions.publishErrors().length > 0" role="dialog" aria-modal="true">
        <h2>Errores de validación del grafo</h2>
        <p>Corrige estos problemas antes de publicar la política.</p>
        <ul>
          <li *ngFor="let error of actions.publishErrors()">{{ error }}</li>
        </ul>
        <button type="button" class="ghost" (click)="actions.closePublishErrors()">Cerrar</button>
      </section>
    </main>
  `,
  styles: [`
    .designer-page { height: 100dvh; padding: 18px; background: var(--surface); font-family: Inter, sans-serif; display: flex; flex-direction: column; gap: 12px; overflow: hidden; }
    .layout { flex: 1; min-height: 0; display: grid; grid-template-columns: 250px minmax(0, 1fr) 300px; gap: 0; background: var(--surface); overflow: hidden; }
    .canvas-column { min-width: 0; min-height: 0; background: var(--surface); padding: 12px 14px; display: flex; flex-direction: column; gap: 10px; overflow: hidden; }
    app-canvas { display: block; flex: 1; min-height: 0; }
    .chat-strip { display: none; }
    .mobile-chat { display: none; }
    .ghost { color: var(--primary); text-decoration: none; padding: 8px 12px; border-radius: 8px; border: none; background: var(--surface-container-high); }
    .toast { position: fixed; right: 20px; bottom: 20px; background: #0c8f5b; color: #ffffff; padding: 10px 14px; border-radius: 10px; box-shadow: 0 8px 20px rgba(12,143,91,0.28); z-index: 8; }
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
  `],
})
export class PolicyDesignerComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild(CanvasComponent) private readonly canvas?: CanvasComponent;

  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly sync = inject(DiagramSyncService);
  private readonly destroyRef = inject(DestroyRef);

  readonly bootstrap = inject(DesignerBootstrapService);
  readonly actions = inject(DesignerActionsService);

  readonly policyId = signal(this.route.snapshot.params['id'] ?? '');
  readonly selectedNode = signal<SelectedNodeInfo | null>(null);

  private viewReady = false;

  ngOnInit(): void {
    this.route.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const next = params.get('id') ?? '';
        if (next === this.policyId()) {
          return;
        }
        this.policyId.set(next);
        this.selectedNode.set(null);
        this.actions.aiError.set(null);
        this.actions.closePublishErrors();
        this.bootstrap.reset();
        this.sync.flushPendingChanges();
        this.sync.disconnect();

        if (this.viewReady && next) {
          this.bootstrap.init(this.destroyRef);
          void this.bootstrap.run(next, this.canvasCallbacks());
        }
      });
  }

  ngAfterViewInit(): void {
    this.viewReady = true;
    const policyId = this.policyId();
    if (!policyId) {
      return;
    }
    this.bootstrap.init(this.destroyRef);
    void this.bootstrap.run(policyId, this.canvasCallbacks());
  }

  ngOnDestroy(): void {
    this.sync.flushPendingChanges(this.policyId());
    this.sync.disconnect();
  }

  @HostListener('window:beforeunload')
  onBeforeUnload(): void {
    this.sync.flushPendingChanges(this.policyId());
  }

  // ── Canvas events ──────────────────────────────────────────────────────────

  onLocalCanvasChange(payload: DiagramUpdatePayload): void {
    if (this.bootstrap.isReadOnly()) {
      return;
    }
    this.actions.publishLocalChange(this.policyId(), payload);
  }

  onSelectedNodeChange(node: SelectedNodeInfo | null): void {
    this.selectedNode.set(node);
  }

  onNodePropertyUpdated(update: NodePropertyUpdate): void {
    if (!this.canvas) {
      return;
    }
    this.canvas.requestApplyChangesOnNextLocalChange();
    this.canvas.updateNodeProperties(update);

    this.actions.applyNodeProperty(this.policyId(), update, {
      applyOnCanvas: () => {}, // already called above
      publishSnapshot: () => this.canvas!.publishCurrentSnapshot(),
      clearSelection: () => this.canvas!.clearSelection(),
    });

    // Refresh local selected-node state after applying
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

  // ── Toolbar actions ────────────────────────────────────────────────────────

  async saveDraft(): Promise<void> {
    await this.actions.saveDraft(this.policyId(), {
      isReadOnly: () => this.bootstrap.isReadOnly(),
      isPublishing: () => this.actions.publishing(),
      applyExternalChanges: (p) => this.canvas?.applyExternalChanges(p as never),
      setReadOnly: (v) => {
        this.bootstrap.isReadOnly.set(v);
        this.canvas?.setReadOnly(v);
      },
    });
  }

  async publishPolicy(): Promise<void> {
    // 1. Limpiar nodos inválidos del modelo GoJS antes de publicar.
    //    Si se eliminaron artefactos, forzar un flush al backend para que el estado
    //    persistido en MongoDB sea coherente antes de la validación de publicación.
    if (this.canvas?.sanitizeDiagramBeforePublish()) {
      this.canvas.publishCurrentSnapshot();
      // Pequeña pausa para que el flush STOMP llegue al backend antes de /publish.
      await new Promise<void>((resolve) => setTimeout(resolve, 800));
    }

    // 2. Publicar política (validación completa en backend).
    await this.actions.publishPolicy(this.policyId(), {
      isReadOnly: () => this.bootstrap.isReadOnly(),
      setReadOnly: (v) => {
        this.bootstrap.isReadOnly.set(v);
        this.canvas?.setReadOnly(v);
      },
    });
  }


  async onAiPrompt(prompt: string): Promise<void> {
    if (!this.canvas) {
      this.actions.aiError.set('El lienzo aún no está listo para recibir comandos.');
      return;
    }
    await this.actions.requestAiCommands(prompt, this.policyId(), (commands) => {
      this.canvas!.applyDiagramCommands(commands as never[]);
    });
  }

  logout(): void {
    this.auth.logout();
  }

  // ── Private helpers ────────────────────────────────────────────────────────

  private canvasCallbacks() {
    return {
      applyExternalChanges: (p: unknown) => this.canvas?.applyExternalChanges(p as never),
      setReadOnly: (v: boolean) => {
        this.bootstrap.isReadOnly.set(v);
        this.canvas?.setReadOnly(v);
      },
    };
  }
}
