import { AfterViewInit, ChangeDetectionStrategy, Component, DestroyRef, OnDestroy, ViewChild, signal } from '@angular/core';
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
import { CanvasComponent } from './canvas/canvas.component';
import { PopoverJsonComponent } from './canvas/popover-json.component';
import { AiChatComponent } from './ai-chat/ai-chat.component';

@Component({
  standalone: true,
  selector: 'app-policy-designer',
  imports: [CommonModule, CanvasComponent, PopoverJsonComponent, AiChatComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="designer-page">
      <header class="toolbar">
        <div>
          <h1>Diseñador de Políticas</h1>
          <p>ID: {{ policyId() }}</p>
        </div>
        <div class="toolbar-actions">
          <button class="btn-primary" (click)="openJsonPopover()">Configurar JSON del nodo</button>
          <button type="button" class="ghost" (click)="logout()">Cerrar sesion</button>
        </div>
      </header>

      <section class="workspace">
        <app-canvas (localChange)="onLocalCanvasChange($event)"></app-canvas>
        <aside class="ai-rail">
          <app-ai-chat
            [busy]="aiLoading()"
            [error]="aiError()"
            [explanation]="aiExplanation()"
            (promptRequested)="onAiPrompt($event)"
          ></app-ai-chat>
        </aside>
      </section>

      <section class="floating-popover">
        <app-popover-json #popover (save)="onSaveSchema($event)"></app-popover-json>
      </section>
    </main>
  `,
  styles: [
    `
      .designer-page { min-height: 100vh; padding: 24px; background: var(--surface); font-family: Inter, sans-serif; }
      .toolbar { display:flex; justify-content:space-between; align-items:center; padding:16px; background:var(--surface-container-low); border-radius:12px; }
      .toolbar h1 { margin:0; font-size: 24px; font-family: Manrope, sans-serif; letter-spacing: -0.02em; color: var(--on-surface); }
      .toolbar p { margin:6px 0 0; color: var(--on-surface-variant); }
      .toolbar-actions { display:flex; gap:12px; align-items:center; }
      .btn-primary { background: linear-gradient(135deg,var(--primary),var(--primary-container)); color:white; padding:10px 14px; border-radius:8px; border:none; }
      .ghost { color: var(--primary); text-decoration: none; padding: 8px 12px; border-radius: 8px; background: var(--surface-container-high); }
      .workspace { margin-top:16px; background: var(--surface-container); border-radius: 12px; padding: 12px; display: grid; grid-template-columns: minmax(0, 1fr) 360px; gap: 12px; }
      .ai-rail { position: sticky; top: 12px; align-self: start; }
      .floating-popover { position: fixed; right: 24px; top: 90px; z-index: 20; }

      @media (max-width: 1080px) {
        .workspace { grid-template-columns: 1fr; }
        .ai-rail { position: static; }
      }
    `,
  ],
})
export class PolicyDesignerComponent implements AfterViewInit, OnDestroy {
  @ViewChild('popover') private readonly popover?: PopoverJsonComponent;
  @ViewChild(CanvasComponent) private readonly canvas?: CanvasComponent;

  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly sync = inject(DiagramSyncService);
  private readonly commandService = inject(DiagramCommandService);
  private readonly destroyRef = inject(DestroyRef);

  readonly policyId = signal(this.route.snapshot.params['id'] ?? 'sin-id');
  readonly nodeSchema = signal<string>('{}');
  readonly aiLoading = signal(false);
  readonly aiError = signal<string | null>(null);
  readonly aiExplanation = signal<string | null>(null);

  ngAfterViewInit(): void {
    const policyId = this.policyId();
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

  openJsonPopover(): void {
    this.popover?.open(this.nodeSchema());
  }

  onSaveSchema(schema: string): void {
    this.nodeSchema.set(schema);
  }

  onLocalCanvasChange(payload: DiagramUpdatePayload): void {
    this.sync.publishLocalChange(this.policyId(), payload);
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
}
