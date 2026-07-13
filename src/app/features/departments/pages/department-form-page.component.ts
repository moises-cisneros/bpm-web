import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DepartmentAdminService, FuncionarioOption, DepartmentUpsertRequest } from '../services/department-admin.service';
import { DepartmentFormComponent } from '../components/department-form/department-form.component';

@Component({
  standalone: true,
  selector: 'app-department-form-page',
  imports: [CommonModule, DepartmentFormComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-department-form
      [isEdit]="isEdit()"
      [saving]="saving()"
      [funcionarios]="funcionarios()"
      [initialData]="initialData()"
      (save)="onSave($event)"
      (cancel)="onCancel()"
    ></app-department-form>
  `,
  styles: [`
    :host { display: block; height: 100%; }
  `]
})
export class DepartmentFormPageComponent implements OnInit {
  private readonly service = inject(DepartmentAdminService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly isEdit = signal(false);
  readonly saving = signal(false);
  readonly funcionarios = signal<FuncionarioOption[]>([]);
  readonly initialData = signal<{name: string, description: string, funcionarioIds: string[]} | null>(null);

  private departmentId: string | null = null;

  ngOnInit(): void {
    this.service.getFuncionarios()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((items) => {
        this.funcionarios.set(items);
      });

    const id = this.route.snapshot.paramMap.get('id');
    if (id && id !== 'new') {
      this.isEdit.set(true);
      this.departmentId = id;
      this.service.getDepartment(id)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe((dept) => {
          this.initialData.set({
            name: dept.name,
            description: dept.description ?? '',
            // If the backend returns funcionarios_asignados, map them to ids
            funcionarioIds: dept.funcionarios_asignados ? dept.funcionarios_asignados.map((f: any) => f.id) : (dept.funcionarioIds ?? [])
          });
        });
    }
  }

  onSave(payload: DepartmentUpsertRequest): void {
    this.saving.set(true);
    const request$ = this.departmentId
      ? this.service.updateDepartment(this.departmentId, payload)
      : this.service.createDepartment(payload);

    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: async () => {
        this.saving.set(false);
        await this.router.navigate(['/departments']);
      },
      error: () => {
        this.saving.set(false);
        // Podríamos mostrar un error toast aquí
      },
    });
  }

  onCancel(): void {
    void this.router.navigate(['/departments']);
  }
}
