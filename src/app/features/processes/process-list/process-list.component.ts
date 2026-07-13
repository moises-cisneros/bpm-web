import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnDestroy,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TaskService } from '../services/task.service';
import type { TaskSummaryResponse } from '../../../features/processes/models/process.model';

@Component({
  standalone: true,
  selector: 'app-task-list',
  imports: [CommonModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page">
      <header>
        <h1>Mis tareas</h1>
        <select [value]="statusFilter()" (change)="onFilterChange($any($event.target).value)">
          <option value="">Todas</option>
          <option value="AVAILABLE">Disponibles</option>
          <option value="IN_PROGRESS">En progreso</option>
          <option value="COMPLETED">Completadas</option>
        </select>
      </header>

      <div class="cards">
        @for (task of tasks(); track task.taskId) {
          <article class="task-card" [class]="statusClass(task.status)">
            <h2>{{ task.actionDescription }}</h2>
            <p>{{ task.policyName }}</p>
            <p class="meta">Estado: {{ task.status }}</p>
            <a [routerLink]="['/funcionario/tasks', task.taskId]">Abrir</a>
          </article>
        }
      </div>
    </section>
  `,
  styles: [`
    .page { padding: 16px; font-family: Inter, sans-serif; }
    header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
    select { border: none; border-radius: 8px; padding: 8px 10px; background: var(--surface-container-high); color: var(--on-surface); }
    .cards { display: grid; gap: 12px; }
    .task-card {
      background: var(--surface-container-lowest); border: 1px solid var(--outline-variant);
      border-left: 4px solid transparent; border-radius: 12px; padding: 14px;
    }
    .task-card.status-pending { border-left-color: var(--status-pending, #94A3B8); }
    .task-card.status-active { border-left-color: var(--status-active, var(--primary)); }
    .task-card.status-done { border-left-color: var(--status-done, #137333); }
    .task-card.status-blocked { border-left-color: var(--status-blocked, var(--error)); }
    .meta { color: var(--on-surface-variant); font-size: 0.85rem; }
  `],
})
export class ProcessListComponent implements OnInit, OnDestroy {
  private readonly ProcessService = inject(TaskService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly destroy$ = new Subject<void>();

  readonly tasks = signal<TaskSummaryResponse[]>([]);
  readonly statusFilter = signal('');

  ngOnInit(): void {
    this.loadTasks();
    this.ProcessService.listenForNewTasks()
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => this.loadTasks());
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  onFilterChange(value: string): void {
    this.statusFilter.set(value);
    this.loadTasks();
  }

  statusClass(status: string): string {
    const normalized = status.toUpperCase();
    if (normalized === 'AVAILABLE') return 'status-pending';
    if (normalized === 'IN_PROGRESS') return 'status-active';
    if (normalized === 'COMPLETED') return 'status-done';
    return 'status-blocked';
  }

  private loadTasks(): void {
    const filter = this.statusFilter();
    this.ProcessService.getMyTasks(filter || undefined)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((items) => this.tasks.set(items));
  }
}
