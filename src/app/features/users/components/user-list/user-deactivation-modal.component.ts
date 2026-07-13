import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {  AdminUserRecord  } from '../../../departments/services/user-admin.service';

@Component({
  standalone: true,
  selector: 'app-user-deactivation-modal',
  imports: [CommonModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="modal-backdrop" (click)="cancel.emit()"></div>
    <div class="modal-content" role="dialog" aria-modal="true">
      <h3>Desactivar Usuario</h3>
      <p class="description">
        Estás a punto de desactivar a <strong>{{ user?.firstName }} {{ user?.lastName }}</strong>.
        Esto evitará que pueda iniciar sesión o que se le asignen nuevos trámites.
        @if (user?.pendingTasksCount) {
          <br><span class="warning-text">Atención: Este usuario tiene {{ user?.pendingTasksCount }} tarea(s) pendiente(s). Deberás reasignarlas.</span>
        }
      </p>

      <label class="field">
        <span>Motivo de baja (Requerido)</span>
        <textarea 
          [(ngModel)]="reason" 
          placeholder="Escribe el motivo de la desactivación..."
          rows="3"
        ></textarea>
      </label>

      <div class="actions">
        <button class="btn-ghost" (click)="cancel.emit()">Cancelar</button>
        <button 
          class="btn-danger" 
          [disabled]="reason().trim().length < 5"
          (click)="onConfirm()"
        >
          Continuar
        </button>
      </div>
    </div>
  `,
  styles: [`
    .modal-backdrop { position: fixed; inset: 0; background: rgba(0,0,0,0.4); z-index: 50; }
    .modal-content {
      position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%);
      background: var(--surface-container-lowest); border-radius: 12px; padding: 24px;
      width: 400px; max-width: 90vw; z-index: 51; box-shadow: 0 4px 24px rgba(0,0,0,0.2);
      font-family: Inter, sans-serif;
    }
    h3 { margin: 0 0 12px; font-family: Manrope, sans-serif; }
    .description { color: var(--on-surface-variant); font-size: 0.9rem; margin-bottom: 20px; line-height: 1.5; }
    .warning-text { color: var(--error); font-weight: bold; }
    .field { display: flex; flex-direction: column; gap: 8px; margin-bottom: 24px; }
    .field span { font-size: 0.8rem; font-weight: 600; color: var(--on-surface-variant); }
    textarea { 
      padding: 10px; border-radius: 8px; border: 1px solid var(--surface-container-highest);
      background: var(--surface-container-lowest); color: var(--on-surface); font-family: Inter, sans-serif; resize: vertical;
    }
    .actions { display: flex; justify-content: flex-end; gap: 12px; }
    .btn-ghost { padding: 8px 16px; border-radius: 8px; border: none; background: transparent; color: var(--on-surface); cursor: pointer; }
    .btn-danger { padding: 8px 16px; border-radius: 8px; border: none; background: var(--error); color: white; cursor: pointer; font-weight: bold; }
    .btn-danger:disabled { opacity: 0.5; cursor: not-allowed; }
  `]
})
export class UserDeactivationModalComponent {
  @Input({ required: true }) user!: AdminUserRecord | null;
  
  @Output() confirm = new EventEmitter<string>();
  @Output() cancel = new EventEmitter<void>();

  readonly reason = signal('');

  onConfirm(): void {
    if (this.reason().trim().length >= 5) {
      this.confirm.emit(this.reason().trim());
    }
  }
}
