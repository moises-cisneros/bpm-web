import { ChangeDetectionStrategy, Component, inject, OnInit, signal, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DepartmentAdminService } from '../services/department-admin.service';
import { ConfirmationDialogService } from '../../../shared/components/confirmation-dialog/confirmation-dialog.service';
import { Department } from '../models/department.model';
import { DepartmentListComponent } from '../components/department-list/department-list.component';
import { Router } from '@angular/router';

@Component({
  standalone: true,
  selector: 'app-department-list-page',
  imports: [CommonModule, DepartmentListComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-department-list
      [departments]="departments()"
      [loading]="loading()"
      [error]="error()"
      (delete)="onDelete($event)"
      (edit)="onEdit($event)"
      (create)="onCreate()"
    ></app-department-list>
  `,
  styles: [`
    :host { display: block; height: 100%; }
  `]
})
export class DepartmentListPageComponent implements OnInit {
  private readonly service = inject(DepartmentAdminService);
  private readonly dialog = inject(ConfirmationDialogService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);

  readonly departments = signal<Department[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.load();
  }

  private load(): void {
    this.loading.set(true);
    this.error.set(null);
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

  async onDelete(dept: Department): Promise<void> {
    if (dept.funcionarios_asignados && dept.funcionarios_asignados.length > 0) {
      await this.dialog.warnMissingData('No se puede eliminar', ['El departamento tiene funcionarios asignados. Reasigne los funcionarios antes de eliminar.']);
      return;
    }

    const confirmed = await this.dialog.confirmDelete(`el departamento "${dept.name}"`);
    if (!confirmed) return;

    this.service.deleteDepartment(dept.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.dialog.toastSuccess('Departamento eliminado exitosamente');
          this.load();
        },
        error: () => this.error.set('No fue posible eliminar el departamento. Verifica si hay restricciones del backend.'),
      });
  }

  onEdit(dept: Department): void {
    void this.router.navigate(['/departments', dept.id, 'edit']);
  }

  onCreate(): void {
    void this.router.navigate(['/departments', 'new']);
  }
}
