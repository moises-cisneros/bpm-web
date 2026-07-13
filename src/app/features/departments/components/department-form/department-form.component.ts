import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DepartmentAdminService, type FuncionarioOption } from '../../services/department-admin.service';

@Component({
  standalone: true,
  selector: 'app-department-form',
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page">
      <header>
        <h1>{{ isEdit() ? 'Editar' : 'Nuevo' }} departamento</h1>
        <a routerLink="/departments">Volver</a>
      </header>

      <form [formGroup]="form" (ngSubmit)="submit()">
        <label>
          <span>Nombre</span>
          <input formControlName="name" />
        </label>
        <label>
          <span>Descripción</span>
          <textarea formControlName="description" rows="3"></textarea>
        </label>
        <label>
          <span>Color</span>
          <input formControlName="color_code" type="color" />
        </label>

        <fieldset>
          <legend>Funcionarios asignados</legend>
          @for (user of funcionarios(); track user.id) {
            <label class="check">
              <input
                type="checkbox"
                [checked]="selectedFuncionarios().includes(user.id)"
                (change)="toggleFuncionario(user.id, $any($event.target).checked)"
              />
              <span>{{ user.fullName }} ({{ user.email }})</span>
            </label>
          }
        </fieldset>

        <button type="submit" [disabled]="form.invalid || saving()">
          {{ saving() ? 'Guardando…' : 'Guardar' }}
        </button>
      </form>
    </section>
  `,
  styles: [`
    .page { padding: 16px; max-width: 640px; font-family: Inter, sans-serif; }
    header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
    form { display: flex; flex-direction: column; gap: 12px; }
    label, fieldset { display: flex; flex-direction: column; gap: 6px; color: var(--on-surface-variant); }
    input, textarea { border: none; border-radius: 8px; padding: 10px; background: var(--surface-container-high); color: var(--on-surface); }
    fieldset { border: 1px solid var(--outline-variant); border-radius: 10px; padding: 10px; }
    .check { flex-direction: row; align-items: center; gap: 8px; color: var(--on-surface); }
    button { align-self: flex-start; border: none; border-radius: 8px; padding: 10px 14px; background: var(--primary); color: var(--surface-container-lowest); cursor: pointer; }
    button:disabled { opacity: 0.6; cursor: not-allowed; }
  `],
})
export class DepartmentFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(DepartmentAdminService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly isEdit = signal(false);
  readonly saving = signal(false);
  readonly funcionarios = signal<FuncionarioOption[]>([]);
  readonly selectedFuncionarios = signal<string[]>([]);

  readonly form = this.fb.group({
    name: ['', Validators.required],
    description: [''],
    color_code: ['#1A73E8'],
  });

  private departmentId: string | null = null;

  ngOnInit(): void {
    this.service.getFuncionarios()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((items) => this.funcionarios.set(items));

    const id = this.route.snapshot.paramMap.get('id');
    if (id && id !== 'new') {
      this.isEdit.set(true);
      this.departmentId = id;
      this.service.getDepartment(id)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe((dept) => {
          this.form.patchValue({
            name: dept.name,
            description: dept.description ?? '',
            color_code: dept.color_code ?? '#1A73E8',
          });
          this.selectedFuncionarios.set(dept.funcionarioIds ?? []);
        });
    }
  }

  toggleFuncionario(id: string, checked: boolean): void {
    this.selectedFuncionarios.update((current) =>
      checked ? [...new Set([...current, id])] : current.filter((entry) => entry !== id),
    );
  }

  submit(): void {
    if (this.form.invalid) return;
    this.saving.set(true);
    const raw = this.form.getRawValue();
    const payload = {
      name: raw.name ?? '',
      description: raw.description ?? '',
      color_code: raw.color_code ?? '#1A73E8',
      funcionarioIds: this.selectedFuncionarios(),
    };

    const request$ = this.departmentId
      ? this.service.updateDepartment(this.departmentId, payload)
      : this.service.createDepartment(payload);

    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: async () => {
        this.saving.set(false);
        await this.router.navigate(['/departments']);
      },
      error: () => this.saving.set(false),
    });
  }
}
