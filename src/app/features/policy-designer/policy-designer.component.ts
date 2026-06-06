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
import { AiCommandPanelComponent } from './ai-command-panel/ai-command-panel.component';
import { CollaborationIndicatorComponent } from './collaboration-indicator/collaboration-indicator.component';
import { NodePanelComponent } from './node-panel/node-panel.component';
import { EditorToolbarComponent } from './editor-toolbar.component';
import { DesignerBootstrapService } from './designer-bootstrap.service';
import { DesignerActionsService } from './designer-actions.service';
import type { DiagramUpdatePayload } from '../../shared/models/realtime.models';
import type { NodePropertyUpdate, SelectedNodeInfo } from '../../shared/models/designer.models';
import type { PolicyPublishRequest } from '../../shared/models/sla.models';

interface SlaActionRow {
  nodeId: string;
  label: string;
  days: number;
  hours: number;
  minutes: number;
}

@Component({
  standalone: true,
  selector: 'app-policy-designer',
  imports: [
    CommonModule,
    CanvasComponent,
    PaletteSidebarComponent,
    PropertySidebarComponent,
    AiCommandPanelComponent,
    CollaborationIndicatorComponent,
    NodePanelComponent,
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

      <app-collaboration-indicator [policyId]="policyId()"></app-collaboration-indicator>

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
            [departments]="bootstrap.departments()"
            (localChange)="onLocalCanvasChange($event)"
            (selectedNodeChange)="onSelectedNodeChange($event)"
          ></app-canvas>

          <section class="chat-strip">
            <app-ai-command-panel
              [busy]="actions.aiLoading()"
              [error]="actions.aiError()"
              [explanation]="actions.aiExplanation()"
              (commandRequested)="onAiPrompt($event)"
            ></app-ai-command-panel>
          </section>
        </section>

        <app-node-panel
          [selectedNode]="selectedNode()"
          (schemaUpdated)="onNodeSchemaUpdated($event)"
        ></app-node-panel>

        <app-property-sidebar
          [selectedNode]="selectedNode()"
          [departments]="bootstrap.departments()"
          (propertyUpdated)="onNodePropertyUpdated($event)"
        ></app-property-sidebar>
      </section>

      <section class="mobile-chat">
        <app-ai-command-panel
          [busy]="actions.aiLoading()"
          [error]="actions.aiError()"
          [explanation]="actions.aiExplanation()"
          (commandRequested)="onAiPrompt($event)"
        ></app-ai-command-panel>
      </section>

      <section class="toast" *ngIf="actions.successToast()">{{ actions.successToast() }}</section>

      <div class="errors-backdrop" *ngIf="publishModalOpen()" (click)="closePublishModal()"></div>
      <section class="publish-modal" *ngIf="publishModalOpen()" role="dialog" aria-modal="true">
        <h2>Configurar SLAs antes de publicar</h2>
        <p>Define fecha global y tiempo por nodo de acción usando días, horas y minutos.</p>

        <label class="modal-field">
          <span>Fecha límite global (UTC)</span>
          <input
            type="datetime-local"
            [value]="publishExpiresAtInput()"
            (input)="publishExpiresAtInput.set($any($event.target).value)"
          />
        </label>

        <div class="time-summary">
          <div><strong>Total disponible:</strong> {{ formatMinutes(totalAvailableMinutes()) }}</div>
          <div><strong>Asignado:</strong> {{ formatMinutes(totalAssignedMinutes()) }}</div>
          <div [class.negative]="remainingMinutes() < 0">
            <strong>Restante:</strong> {{ formatMinutes(remainingMinutes()) }}
          </div>
        </div>

        <div class="sla-grid">
          <div class="sla-row" *ngFor="let row of publishSlaRows(); trackBy: trackBySlaRow">
            <div class="sla-meta">
              <strong>{{ row.label || 'Acción sin nombre' }}</strong>
            </div>
            <label>
              <span>Días</span>
              <select [value]="row.days" (change)="onSlaPartChanged(row.nodeId, 'days', $any($event.target).value)">
                <option *ngFor="let day of dayOptions" [value]="day">{{ day }}</option>
              </select>
            </label>
            <label>
              <span>Horas</span>
              <select [value]="row.hours" (change)="onSlaPartChanged(row.nodeId, 'hours', $any($event.target).value)">
                <option *ngFor="let hour of hourOptions" [value]="hour">{{ hour }}</option>
              </select>
            </label>
            <label>
              <span>Minutos</span>
              <select [value]="row.minutes" (change)="onSlaPartChanged(row.nodeId, 'minutes', $any($event.target).value)">
                <option *ngFor="let minute of minuteOptions" [value]="minute">{{ minute }}</option>
              </select>
            </label>
          </div>
        </div>

        <div class="modal-actions">
          <button type="button" class="ghost" (click)="cancelPublishModal()">Cancelar</button>
          <button type="button" class="publish" [disabled]="remainingMinutes() < 0" (click)="confirmPublishWithSla()">Publicar ahora</button>
        </div>
      </section>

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
    .layout { flex: 1; min-height: 0; display: grid; grid-template-columns: 250px minmax(0, 1fr) 280px 300px; gap: 0; background: var(--surface); overflow: hidden; }
    .canvas-column { min-width: 0; min-height: 0; background: var(--surface); padding: 12px 14px; display: flex; flex-direction: column; gap: 10px; overflow: hidden; }
    app-canvas { display: block; flex: 1; min-height: 0; }
    .chat-strip { display: none; }
    .mobile-chat { display: none; }
    .ghost { color: var(--primary); text-decoration: none; padding: 8px 12px; border-radius: 8px; border: none; background: var(--surface-container-high); }
    .toast { position: fixed; right: 20px; bottom: 20px; background: #0c8f5b; color: #ffffff; padding: 10px 14px; border-radius: 10px; box-shadow: 0 8px 20px rgba(12,143,91,0.28); z-index: 8; }
    .errors-backdrop { position: fixed; inset: 0; background: color-mix(in srgb, var(--on-surface) 32%, transparent); z-index: 8; }
    .publish-errors { position: fixed; left: 50%; bottom: 0; transform: translateX(-50%); width: min(94vw, 760px); max-height: min(70vh, 560px); background: var(--surface-container-lowest); border-radius: 16px 16px 0 0; padding: 18px; overflow: auto; z-index: 9; display: flex; flex-direction: column; gap: 12px; }
    .publish-modal { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); width: min(94vw, 760px); max-height: min(88vh, 720px); background: var(--surface-container-lowest); border-radius: 16px; padding: 18px; overflow-y: auto; z-index: 9; display: flex; flex-direction: column; gap: 12px; box-shadow: 0 10px 35px color-mix(in srgb, var(--on-surface) 20%, transparent); }
    .modal-field { display: flex; flex-direction: column; gap: 6px; }
    .modal-field span { color: var(--on-surface-variant); font-size: 12px; text-transform: uppercase; letter-spacing: 0.03em; }
    .modal-field input, .sla-row select { border: none; border-radius: 10px; background: var(--surface-container-high); color: var(--on-surface); padding: 10px 12px; font-family: Inter, sans-serif; }
    .time-summary { display: grid; gap: 4px; background: var(--surface-container-low); border-radius: 10px; padding: 10px 12px; color: var(--on-surface); }
    .time-summary .negative { color: var(--error); font-weight: 700; }
    .sla-grid { display: grid; gap: 8px; }
    .sla-row { display: grid; grid-template-columns: minmax(0, 1fr) 120px 120px 120px; gap: 8px; align-items: end; background: var(--surface-container-low); border-radius: 10px; padding: 10px; }
    .sla-meta { display: flex; flex-direction: column; gap: 2px; }
    .sla-row label { display: flex; flex-direction: column; gap: 4px; }
    .sla-row label span { color: var(--on-surface-variant); font-size: 11px; text-transform: uppercase; }
    .modal-actions { display: flex; justify-content: flex-end; gap: 8px; }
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
  readonly publishModalOpen = signal(false);
  readonly publishExpiresAtInput = signal('');
  readonly publishSlaRows = signal<SlaActionRow[]>([]);
  readonly dayOptions = Array.from({ length: 31 }, (_, i) => i);
  readonly hourOptions = Array.from({ length: 24 }, (_, i) => i);
  readonly minuteOptions = Array.from({ length: 60 }, (_, i) => i);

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
    const snapshot = this.canvas?.getCurrentSnapshot();
    if (!snapshot) {
      return;
    }

    const actionRows = snapshot.nodes
      .filter((node) => String(node.type).toUpperCase() === 'ACTION')
      .map((node) => ({
        nodeId: node.id,
        label: typeof node.label === 'string' ? node.label : '',
        days: 0,
        hours: 1,
        minutes: 0,
      }));

    if (actionRows.length === 0) {
      this.actions.publishErrors.set(['No hay nodos ACTION para configurar SLA.']);
      return;
    }

    this.publishSlaRows.set(actionRows);
    this.publishExpiresAtInput.set(this.toLocalDateInput(new Date(Date.now() + 24 * 60 * 60 * 1000)));
    this.publishModalOpen.set(true);
  }

  closePublishModal(): void {
    this.publishModalOpen.set(false);
  }

  cancelPublishModal(): void {
    this.publishModalOpen.set(false);
    this.publishExpiresAtInput.set('');
    this.publishSlaRows.set([]);
  }

  onSlaPartChanged(nodeId: string, part: 'days' | 'hours' | 'minutes', raw: string): void {
    const parsed = Number(raw);
    const safe = Number.isFinite(parsed) ? Math.max(0, Math.trunc(parsed)) : 0;
    this.publishSlaRows.update((rows) =>
      rows.map((row) => (row.nodeId === nodeId ? { ...row, [part]: safe } : row)));
  }

  async confirmPublishWithSla(): Promise<void> {
    if (this.remainingMinutes() < 0) {
      this.actions.publishErrors.set(['La suma de SLA excede el tiempo total disponible.']);
      return;
    }
    const hasInvalidSla = this.publishSlaRows().some((row) => ((row.days * 24 * 60) + (row.hours * 60) + row.minutes) <= 0);
    if (hasInvalidSla) {
      this.actions.publishErrors.set(['Cada nodo ACTION debe tener un SLA mayor a 0 minutos.']);
      return;
    }
    const expiresInput = this.publishExpiresAtInput().trim();
    if (!expiresInput) {
      this.actions.publishErrors.set(['Debes definir una fecha límite global.']);
      return;
    }

    const expiresDate = new Date(expiresInput);
    if (Number.isNaN(expiresDate.getTime())) {
      this.actions.publishErrors.set(['La fecha límite global no es válida.']);
      return;
    }

    if (this.canvas?.sanitizeDiagramBeforePublish()) {
      this.canvas.publishCurrentSnapshot();
      await new Promise<void>((resolve) => setTimeout(resolve, 800));
    }

    const slaConfiguration: Record<string, number> = {};
    for (const row of this.publishSlaRows()) {
      slaConfiguration[row.nodeId] = Math.trunc((row.days * 24 * 60) + (row.hours * 60) + row.minutes);
    }

    const payload: PolicyPublishRequest = {
      expiresAt: expiresDate.toISOString(),
      slaConfiguration,
    };

    await this.actions.publishPolicy(this.policyId(), payload, {
      isReadOnly: () => this.bootstrap.isReadOnly(),
      setReadOnly: (v) => {
        this.bootstrap.isReadOnly.set(v);
        this.canvas?.setReadOnly(v);
      },
    });
    this.cancelPublishModal();
  }


  onNodeSchemaUpdated(event: { nodeId: string; formSchema: SelectedNodeInfo['formSchema'] }): void {
    this.onNodePropertyUpdated({
      id: event.nodeId,
      formSchema: event.formSchema,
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

  trackBySlaRow(_: number, row: SlaActionRow): string {
    return row.nodeId;
  }

  totalAvailableMinutes(): number {
    const expiresInput = this.publishExpiresAtInput().trim();
    if (!expiresInput) {
      return 0;
    }
    const expiresDate = new Date(expiresInput);
    if (Number.isNaN(expiresDate.getTime())) {
      return 0;
    }
    return Math.max(0, Math.floor((expiresDate.getTime() - Date.now()) / 60000));
  }

  totalAssignedMinutes(): number {
    return this.publishSlaRows()
      .reduce((acc, row) => acc + (row.days * 24 * 60) + (row.hours * 60) + row.minutes, 0);
  }

  remainingMinutes(): number {
    return this.totalAvailableMinutes() - this.totalAssignedMinutes();
  }

  formatMinutes(totalMinutes: number): string {
    const sign = totalMinutes < 0 ? '-' : '';
    const abs = Math.abs(totalMinutes);
    const days = Math.floor(abs / (24 * 60));
    const hours = Math.floor((abs % (24 * 60)) / 60);
    const minutes = abs % 60;
    return `${sign}${days}d ${hours}h ${minutes}m`;
  }

  private toLocalDateInput(value: Date): string {
    const pad = (part: number): string => String(part).padStart(2, '0');
    const yyyy = value.getFullYear();
    const mm = pad(value.getMonth() + 1);
    const dd = pad(value.getDate());
    const hh = pad(value.getHours());
    const min = pad(value.getMinutes());
    return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
  }
}
