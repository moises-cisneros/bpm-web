import { AfterViewInit, ChangeDetectionStrategy, Component, DestroyRef, OnDestroy, OnInit, ViewChild, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '../../core/auth/auth.service';
import { DiagramSyncService } from '../../core/stomp/diagram-sync.service';
import type { DiagramSnapshot, DiagramUpdatePayload } from '../../shared/models/realtime.models';
import { DiagramCommandService } from '../../core/api/diagram-command.service';
import { DepartmentsService } from '../../core/api/departments.service';
import { CanvasComponent } from './canvas/canvas.component';
import type { Department } from '../../shared/models/department.models';
import type { NodePropertyUpdate, SelectedNodeInfo } from '../../shared/models/designer.models';
import { PaletteSidebarComponent } from './palette-sidebar.component';
import { PropertySidebarComponent } from './property-sidebar.component';
import { AiChatComponent } from './ai-chat/ai-chat.component';

@Component({
  standalone: true,
  selector: 'app-policy-designer',
  imports: [CommonModule, CanvasComponent, PaletteSidebarComponent, PropertySidebarComponent, AiChatComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="designer-page">
      <header class="toolbar">
        <div>
          <h1>Diseñador de Políticas</h1>
          <p>ID: {{ policyId() }}</p>
        </div>
        <div class="toolbar-actions">
          <button type="button" class="ghost" (click)="logout()">Cerrar sesion</button>
        </div>
      </header>

      <section class="layout">
        <app-palette-sidebar
          [departments]="departments()"
          [loading]="departmentsLoading()"
          [error]="departmentsError()"
        ></app-palette-sidebar>

        <section class="canvas-column">
          <app-canvas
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
    </main>
  `,
  styles: [
    `
      .designer-page { min-height: 100vh; padding: 18px; background: var(--surface); font-family: Inter, sans-serif; display: flex; flex-direction: column; gap: 12px; }
      .toolbar { display:flex; justify-content:space-between; align-items:center; padding:16px; background:var(--surface-container-low); border-radius:12px; }
      .toolbar h1 { margin:0; font-size: 24px; font-family: Manrope, sans-serif; letter-spacing: -0.02em; color: var(--on-surface); }
      .toolbar p { margin:6px 0 0; color: var(--on-surface-variant); }
      .toolbar-actions { display:flex; gap:12px; align-items:center; }
      .ghost { color: var(--primary); text-decoration: none; padding: 8px 12px; border-radius: 8px; background: var(--surface-container-high); }
      .layout { min-height: calc(100vh - 118px); display: grid; grid-template-columns: 250px minmax(0, 1fr) 300px; gap: 0; background: var(--surface); }
      .canvas-column { background: var(--surface); padding: 12px 14px; display: flex; flex-direction: column; gap: 10px; }
      .chat-strip { display: none; }
      .mobile-chat { display: none; }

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
  private readonly destroyRef = inject(DestroyRef);

  readonly policyId = signal(this.route.snapshot.params['id'] ?? '');
  readonly departments = signal<Department[]>([]);
  readonly departmentsLoading = signal(false);
  readonly departmentsError = signal<string | null>(null);
  readonly selectedNode = signal<SelectedNodeInfo | null>(null);
  readonly aiLoading = signal(false);
  readonly aiError = signal<string | null>(null);
  readonly aiExplanation = signal<string | null>(null);

  ngOnInit(): void {
    this.loadDepartments();
  }

  ngAfterViewInit(): void {
    const policyId = this.policyId();
    if (!policyId) {
      return;
    }

    this.sync.remoteChanges$(policyId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((payload: DiagramSnapshot) => {
        this.sync.applyRemoteChange(policyId, payload, (remotePayload) => {
          this.canvas?.applyExternalChanges(remotePayload);
        });
      });
  }

  ngOnDestroy(): void {
    this.sync.disconnect();
  }

  onLocalCanvasChange(payload: DiagramUpdatePayload): void {
    this.sync.publishLocalChange(this.policyId(), payload);
  }

  onSelectedNodeChange(node: SelectedNodeInfo | null): void {
    this.selectedNode.set(node);
  }

  onNodePropertyUpdated(update: NodePropertyUpdate): void {
    this.canvas?.updateNodeProperties(update);

    const current = this.selectedNode();
    if (current && current.id === update.id) {
      this.selectedNode.set({
        ...current,
        label: update.label ?? current.label,
        departmentName: update.departmentName ?? current.departmentName,
      });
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

  private async loadDepartments(): Promise<void> {
    this.departmentsLoading.set(true);
    this.departmentsError.set(null);
    try {
      const departments = await firstValueFrom(this.departmentsService.getDepartments());
      this.departments.set(departments);
    } catch (error) {
      if (error instanceof HttpErrorResponse) {
        const detail = (error.error && typeof error.error === 'object' && 'detail' in error.error)
          ? String((error.error as { detail?: unknown }).detail ?? '')
          : '';
        this.departmentsError.set(detail || `HTTP ${error.status}: no se pudieron cargar departamentos.`);
      } else {
        this.departmentsError.set('No se pudieron cargar departamentos.');
      }
    } finally {
      this.departmentsLoading.set(false);
    }
  }
}
