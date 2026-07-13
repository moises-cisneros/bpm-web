import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { PoliciesService } from '../../policies/services/policies.service';
import type { AdminTaskKpi } from '../../../shared/models/sla.models';

@Component({
  standalone: true,
  selector: 'app-kpi',
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="view">
      <h2>KPI</h2>
      <p>Monitoreo de tareas activas y vencidas con reasignación.</p>

      <button type="button" class="ghost" (click)="load()">Actualizar</button>

      <div class="table" *ngIf="tasks().length > 0">
        <div class="row head">
          <span>Política</span>
          <span>Cliente</span>
          <span>Estado</span>
          <span>Deadline</span>
          <span>Acciones</span>
        </div>

        <div class="row" *ngFor="let task of tasks(); trackBy: trackByTask" [class.overdue]="isOverdue(task)">
          <span>{{ task.policyName }}</span>
          <span>{{ task.clientName }}</span>
          <span>{{ task.status }}</span>
          <span>{{ task.deadline ? (task.deadline | date:'short') : '—' }}</span>
          <span>
            <button
              type="button"
              class="publish"
              [disabled]="!isOverdue(task)"
              (click)="openReassign(task)"
            >
              Reasignar/Penalizar
            </button>
          </span>
        </div>
      </div>

      <p *ngIf="tasks().length === 0">No hay tareas activas para mostrar.</p>
    </section>

    <div class="errors-backdrop" *ngIf="reassignModalOpen()" (click)="closeReassign()"></div>
    <section class="modal" *ngIf="reassignModalOpen() && selectedTask()" role="dialog" aria-modal="true">
      <h3>Reasignar tarea vencida</h3>
      <p>{{ selectedTask()!.policyName }} — {{ selectedTask()!.clientName }}</p>

      <label class="field">
        <span>Nuevo plazo (minutos)</span>
        <input type="number" min="1" [value]="reassignMinutes()" (input)="onMinutesChanged($any($event.target).value)" />
      </label>

      <div class="actions">
        <button type="button" class="ghost" (click)="closeReassign()">Cancelar</button>
        <button type="button" class="publish" (click)="confirmReassign()">Confirmar</button>
      </div>
    </section>
  `,
  styles: [
    `
      .view { min-height: calc(100vh - 24px); border-radius: 14px; padding: 22px; background: var(--surface-container-low); }
      h2 { margin: 0; font-size: 1.3rem; font-family: Manrope, sans-serif; color: var(--on-surface); }
      p { margin-top: 8px; color: var(--on-surface-variant); font-family: Inter, sans-serif; }
      .table { margin-top: 14px; display: grid; gap: 6px; }
      .row { display: grid; grid-template-columns: 1.2fr 1fr 0.8fr 1fr 1fr; gap: 8px; align-items: center; padding: 10px; border-radius: 10px; background: var(--surface-container-lowest); }
      .row.head { font-weight: 700; background: var(--surface-container-high); }
      .row.overdue { border: 1px solid #b63f3f; background: color-mix(in srgb, #b63f3f 8%, var(--surface-container-lowest)); }
      .publish { border: none; border-radius: 10px; padding: 8px 10px; font-family: Inter, sans-serif; cursor: pointer; background: linear-gradient(135deg, #0c8f5b, #45b97a); color: #ffffff; }
      .publish:disabled { opacity: 0.5; cursor: not-allowed; }
      .ghost { border: none; border-radius: 8px; padding: 8px 10px; font-family: Inter, sans-serif; color: var(--primary); background: var(--surface-container-high); cursor: pointer; margin-top: 10px; }
      .errors-backdrop { position: fixed; inset: 0; background: color-mix(in srgb, var(--on-surface) 32%, transparent); z-index: 8; }
      .modal { position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(92vw, 460px); background: var(--surface-container-lowest); border-radius: 14px; padding: 16px; z-index: 9; display: grid; gap: 10px; }
      .field { display: grid; gap: 6px; }
      input { border: none; border-radius: 10px; background: var(--surface-container-high); color: var(--on-surface); padding: 10px 12px; font-family: Manrope, sans-serif; }
      .actions { display: flex; justify-content: flex-end; gap: 8px; }
    `,
  ],
})
export class KpiComponent implements OnInit {
  private readonly policies = inject(PoliciesService);

  readonly tasks = signal<AdminTaskKpi[]>([]);
  readonly reassignModalOpen = signal(false);
  readonly selectedTask = signal<AdminTaskKpi | null>(null);
  readonly reassignMinutes = signal(60);

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    const items = await firstValueFrom(this.policies.getAdminTasksKpi());
    this.tasks.set(items);
  }

  isOverdue(task: AdminTaskKpi): boolean {
    if (task.overdue) {
      return true;
    }
    if (!task.deadline) {
      return false;
    }
    const date = new Date(task.deadline);
    return !Number.isNaN(date.getTime()) && Date.now() > date.getTime();
  }

  openReassign(task: AdminTaskKpi): void {
    this.selectedTask.set(task);
    this.reassignMinutes.set(60);
    this.reassignModalOpen.set(true);
  }

  closeReassign(): void {
    this.reassignModalOpen.set(false);
    this.selectedTask.set(null);
  }

  onMinutesChanged(raw: string): void {
    const parsed = Number(raw);
    this.reassignMinutes.set(Number.isFinite(parsed) ? Math.max(1, Math.trunc(parsed)) : 1);
  }

  async confirmReassign(): Promise<void> {
    const task = this.selectedTask();
    if (!task) {
      return;
    }
    await firstValueFrom(this.policies.reassignTask(task.taskId, { newDeadlineMinutes: this.reassignMinutes() }));
    this.closeReassign();
    await this.load();
  }

  trackByTask(_: number, task: AdminTaskKpi): string {
    return task.taskId;
  }
}
