import { AfterViewInit, ChangeDetectionStrategy, Component, DestroyRef, OnDestroy, ViewChild, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '../../core/auth/auth.service';
import { DiagramSyncService } from '../../core/stomp/diagram-sync.service';
import type { DiagramSnapshot, DiagramUpdatePayload } from '../../shared/models/realtime.models';
import { CanvasComponent } from './canvas/canvas.component';
import { PopoverJsonComponent } from './canvas/popover-json.component';

@Component({
  standalone: true,
  selector: 'app-policy-designer',
  imports: [CommonModule, CanvasComponent, PopoverJsonComponent],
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
      .workspace { margin-top:16px; background: var(--surface-container); border-radius: 12px; padding: 12px; }
      .floating-popover { position: fixed; right: 24px; top: 90px; z-index: 20; }
    `,
  ],
})
export class PolicyDesignerComponent implements AfterViewInit, OnDestroy {
  @ViewChild('popover') private readonly popover?: PopoverJsonComponent;
  @ViewChild(CanvasComponent) private readonly canvas?: CanvasComponent;

  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly sync = inject(DiagramSyncService);
  private readonly destroyRef = inject(DestroyRef);

  readonly policyId = signal(this.route.snapshot.params['id'] ?? 'sin-id');
  readonly nodeSchema = signal<string>('{}');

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

  logout(): void {
    this.auth.logout();
  }
}
