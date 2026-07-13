import { ChangeDetectionStrategy, Component, input, output, effect, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { FuncionarioOption, DepartmentUpsertRequest } from '../../services/department-admin.service';

@Component({
  standalone: true,
  selector: 'app-department-form',
  imports: [CommonModule, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './department-form.component.html',
  styleUrl: './department-form.component.scss'
})
export class DepartmentFormComponent {
  private readonly fb = inject(FormBuilder);

  readonly isEdit = input<boolean>(false);
  readonly saving = input<boolean>(false);
  readonly funcionarios = input<FuncionarioOption[]>([]);
  readonly initialData = input<{name: string, description: string, funcionarioIds: string[]} | null>(null);

  readonly save = output<DepartmentUpsertRequest>();
  readonly cancel = output<void>();

  selectedFuncionarios = [] as string[];

  readonly form = this.fb.group({
    name: ['', Validators.required],
    description: [''],
    color_code: ['#1A73E8'],
  });

  constructor() {
    effect(() => {
      const data = this.initialData();
      if (data) {
        this.form.patchValue({
          name: data.name,
          description: data.description,
        });
        this.selectedFuncionarios = [...data.funcionarioIds];
      }
    });
  }

  // To display currently assigned (when editing) vs available:
  get assignedFuncionariosDetails(): FuncionarioOption[] {
    const data = this.initialData();
    if (!data) return [];
    // Only return the ones that were initially assigned and exist in the all list
    return this.funcionarios().filter(f => data.funcionarioIds.includes(f.id));
  }

  get availableFuncionarios(): FuncionarioOption[] {
    const data = this.initialData();
    if (!data) return this.funcionarios();
    // Only show ones that are NOT currently assigned
    return this.funcionarios().filter(f => !data.funcionarioIds.includes(f.id));
  }

  toggleFuncionario(id: string, checked: boolean): void {
    if (checked) {
      if (!this.selectedFuncionarios.includes(id)) {
        this.selectedFuncionarios.push(id);
      }
    } else {
      this.selectedFuncionarios = this.selectedFuncionarios.filter(fId => fId !== id);
    }
  }

  submit(): void {
    if (this.form.invalid) return;
    const raw = this.form.getRawValue();
    const payload: DepartmentUpsertRequest = {
      name: raw.name ?? '',
      description: raw.description ?? '',
      color_code: raw.color_code ?? '#1A73E8',
      funcionarioIds: this.selectedFuncionarios,
    };
    this.save.emit(payload);
  }
}
