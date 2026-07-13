import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  standalone: true,
  selector: 'app-editor-toolbar',
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="toolbar">
      <div>
        <h1>Diseñador de Políticas</h1>
        <p>ID: {{ policyId }}</p>
      </div>

      <div class="toolbar-actions">
        <button
          type="button"
          class="ghost"
          [disabled]="isReadOnly || saving"
          (click)="saveRequested.emit()"
        >
          {{ saving ? 'Guardando...' : 'Guardar Borrador' }}
        </button>

        <button
          type="button"
          class="publish"
          [disabled]="isReadOnly || publishing || saving"
          (click)="publishRequested.emit()"
        >
          {{ publishing ? 'Publicando...' : 'Publicar Política' }}
        </button>
      </div>
    </header>
  `,
  styles: [
    `
      .toolbar { display:flex; justify-content:space-between; align-items:center; padding:16px; background:var(--surface-container-low); border-radius:12px; }
      .toolbar h1 { margin:0; font-size: 24px; font-family: Manrope, sans-serif; letter-spacing: -0.02em; color: var(--on-surface); }
      .toolbar p { margin:6px 0 0; color: var(--on-surface-variant); font-family: Inter, sans-serif; }
      .toolbar-actions { display:flex; gap:12px; align-items:center; }
      .publish { border: none; border-radius: 10px; padding: 10px 14px; font-family: Inter, sans-serif; cursor: pointer; background: linear-gradient(135deg, #0c8f5b, #45b97a); color: #ffffff; box-shadow: 0 8px 16px rgba(12, 143, 91, 0.28); }
      .ghost { border: none; border-radius: 8px; padding: 8px 12px; font-family: Inter, sans-serif; cursor: pointer; color: var(--primary); background: var(--surface-container-high); }
      .publish:disabled, .ghost:disabled { opacity: 0.65; cursor: not-allowed; }

      @media (max-width: 900px) {
        .toolbar { flex-direction: column; align-items: stretch; gap: 12px; }
        .toolbar-actions { justify-content: flex-end; }
      }
    `,
  ],
})
export class EditorToolbarComponent {
  @Input({ required: true }) policyId = '';
  @Input() saving = false;
  @Input() publishing = false;
  @Input() isReadOnly = false;

  @Output() readonly saveRequested = new EventEmitter<void>();
  @Output() readonly publishRequested = new EventEmitter<void>();
  @Output() readonly logoutRequested = new EventEmitter<void>();
}
