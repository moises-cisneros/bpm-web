import { ChangeDetectionStrategy, Component, EventEmitter, Input, OnInit, Output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {  AdminUserRecord  } from '../../../departments/services/user-admin.service';

interface DepartmentMember {
  id: string;
  name: string;
}

interface ReassignmentMapping {
  taskId: string;
  taskName: string;
  assigneeId: string;
}

@Component({
  standalone: true,
  selector: 'app-task-reassignment-modal',
  imports: [CommonModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="modal-backdrop" (click)="cancel.emit()"></div>
    <div class="modal-content" role="dialog" aria-modal="true">
      <h3>Reasignación de Tareas</h3>
      <p class="description">
        El usuario <strong>{{ user?.firstName }} {{ user?.lastName }}</strong> tiene {{ pendingTasks().length }} tareas pendientes. 
        Asígnalas a otros miembros del departamento antes de proceder con la desactivación.
      </p>

      <div class="tasks-list">
        @for (task of pendingTasks(); track task.taskId; let i = $index) {
          <div class="task-row">
            <span class="task-name">{{ task.taskName }}</span>
            <select 
              [ngModel]="task.assigneeId" 
              (ngModelChange)="updateMapping(i, $event)"
              class="member-select"
            >
              <option value="">-- Seleccionar Nuevo Responsable --</option>
              @for (member of departmentMembers(); track member.id) {
                <option [value]="member.id">{{ member.name }}</option>
              }
            </select>
          </div>
        }
      </div>

      <div class="actions">
        <button class="btn-ghost" (click)="cancel.emit()">Cancelar</button>
        <button 
          class="btn-primary" 
          [disabled]="!allTasksReassigned()"
          (click)="onConfirm()"
        >
          Confirmar y Desactivar
        </button>
      </div>
    </div>
  `,
  styles: [`
    .modal-backdrop { position: fixed; inset: 0; background: rgba(0,0,0,0.4); z-index: 50; }
    .modal-content {
      position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%);
      background: var(--surface-container-lowest); border-radius: 12px; padding: 24px;
      width: 500px; max-width: 90vw; z-index: 51; box-shadow: 0 4px 24px rgba(0,0,0,0.2);
      font-family: Inter, sans-serif; max-height: 80vh; display: flex; flex-direction: column;
    }
    h3 { margin: 0 0 12px; font-family: Manrope, sans-serif; }
    .description { color: var(--on-surface-variant); font-size: 0.9rem; margin-bottom: 20px; line-height: 1.5; }
    .tasks-list { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 12px; margin-bottom: 24px; padding-right: 8px; }
    .task-row { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 12px; background: var(--surface-container-low); border-radius: 8px; }
    .task-name { font-weight: 500; color: var(--on-surface); font-size: 0.9rem; flex: 1; }
    .member-select { padding: 8px; border-radius: 6px; border: 1px solid var(--surface-container-highest); background: var(--surface-container-lowest); color: var(--on-surface); flex: 1; }
    .actions { display: flex; justify-content: flex-end; gap: 12px; margin-top: auto; }
    .btn-ghost { padding: 8px 16px; border-radius: 8px; border: none; background: transparent; color: var(--on-surface); cursor: pointer; }
    .btn-primary { padding: 8px 16px; border-radius: 8px; border: none; background: var(--primary); color: white; cursor: pointer; font-weight: bold; }
    .btn-primary:disabled { opacity: 0.5; cursor: not-allowed; }
  `]
})
export class TaskReassignmentModalComponent implements OnInit {
  @Input({ required: true }) user!: AdminUserRecord | null;
  @Input({ required: true }) deactivationReason!: string;

  @Output() complete = new EventEmitter<ReassignmentMapping[]>();
  @Output() cancel = new EventEmitter<void>();

  readonly departmentMembers = signal<DepartmentMember[]>([]);
  readonly pendingTasks = signal<ReassignmentMapping[]>([]);

  ngOnInit(): void {
    if (!this.user) return;

    // Mock members of same department
    this.departmentMembers.set([
      { id: '10', name: 'Carlos Santos' },
      { id: '11', name: 'Laura Medina' }
    ]);

    // Mock pending tasks based on user.pendingTasksCount
    const tasks: ReassignmentMapping[] = [];
    for (let i = 0; i < (this.user.pendingTasksCount || 0); i++) {
      tasks.push({
        taskId: `t${i}`,
        taskName: `Revisión de expediente #00${i + 1}`,
        assigneeId: ''
      });
    }
    this.pendingTasks.set(tasks);
  }

  updateMapping(index: number, newAssigneeId: string): void {
    this.pendingTasks.update(tasks => {
      const updated = [...tasks];
      updated[index].assigneeId = newAssigneeId;
      return updated;
    });
  }

  allTasksReassigned(): boolean {
    const tasks = this.pendingTasks();
    if (tasks.length === 0) return true;
    return tasks.every(t => t.assigneeId.trim().length > 0);
  }

  onConfirm(): void {
    if (this.allTasksReassigned()) {
      this.complete.emit(this.pendingTasks());
    }
  }
}
