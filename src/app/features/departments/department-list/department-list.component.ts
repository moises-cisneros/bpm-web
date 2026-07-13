import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DepartmentAdminService } from '../services/department-admin.service';
import { ConfirmationDialogService } from '../../../shared/components/confirmation-dialog/confirmation-dialog.service';
import type { Department } from '../../../features/departments/models/department.model';

@Component({
  standalone: true,
  selector: 'app-department-list',
  imports: [CommonModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page">
      <header>
        <h1>Departamentos</h1>
        <a routerLink="/departments/new" class="primary">Nuevo departamento</a>
      </header>

      @if (loading()) {
        <p>Cargando…</p>
      } @else if (error()) {
        <p class="error">{{ error() }}</p>
      } @else {
        <table>
          <thead>
            <tr>
              <th>Nombre</th>
              <th>Descripción</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            @for (dept of departments(); track dept.id) {
              <tr>
                <td>{{ dept.name }}</td>
                <td>{{ dept.description ?? '—' }}</td>
                <td class="actions">
                  <a [routerLink]="['/departments', dept.id, 'edit']">Editar</a>
                  <button type="button" (click)="confirmDelete(dept)">Eliminar</button>
                </td>
              </tr>
            }
          </tbody>
        </table>
      }
    </section>
  `,
  styles: [`
    .page { padding: 16px; font-family: Inter, sans-serif; }
    header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
    h1 { margin: 0; color: var(--on-surface); }
    .primary { text-decoration: none; background: var(--primary); color: var(--surface-container-lowest); padding: 8px 12px; border-radius: 8px; }
    table { width: 100%; border-collapse: collapse; background: var(--surface-container-lowest); border-radius: 12px; overflow: hidden; }
    th, td { padding: 10px 12px; text-align: left; border-bottom: 1px solid var(--outline-variant); color: var(--on-surface); }
    .actions { display: flex; gap: 8px; }
    .actions button { border: none; background: color-mix(in srgb, var(--error) 12%, transparent); color: var(--error); border-radius: 8px; padding: 6px 10px; cursor: pointer; }
    .error { color: var(--error); }
  `],
})
export class DepartmentListComponent implements OnInit {
  private readonly service = inject(DepartmentAdminService);
  private readonly dialog = inject(ConfirmationDialogService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly departments = signal<Department[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.load();
  }

  async confirmDelete(dept: Department): Promise<void> {
    const confirmed = await this.dialog.confirmDelete(`el departamento "${dept.name}"`);
    if (!confirmed) return;

    this.service.deleteDepartment(dept.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.load(),
        error: () => this.error.set('No fue posible eliminar el departamento.'),
      });
  }

  private load(): void {
    this.loading.set(true);
    this.service.getDepartments()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (items) => {
          this.departments.set(items);
          this.loading.set(false);
        },
        error: () => {
          this.error.set('No fue posible cargar departamentos.');
          this.loading.set(false);
        },
      });
  }
}
