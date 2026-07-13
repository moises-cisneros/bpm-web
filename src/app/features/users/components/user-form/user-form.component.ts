import { ChangeDetectionStrategy, Component, input, output, effect, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AdminUserRecord } from '../../../departments/services/user-admin.service';
import { Department } from '../../../departments/models/department.model';

@Component({
  standalone: true,
  selector: 'app-user-form',
  imports: [CommonModule, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './user-form.component.html',
  styleUrl: './user-form.component.scss'
})
export class UserFormComponent {
  private readonly fb = inject(FormBuilder);

  readonly isEdit = input<boolean>(false);
  readonly saving = input<boolean>(false);
  readonly departments = input<Department[]>([]);
  readonly initialData = input<AdminUserRecord | null>(null);

  readonly save = output<any>();
  readonly cancel = output<void>();

  readonly form = this.fb.group({
    nombre: ['', Validators.required],
    apellido: ['', Validators.required],
    correo: ['', [Validators.required, Validators.pattern('^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\\.[a-zA-Z0-9-.]+$')]],
    telefono: [''],
    rol: ['Funcionario', Validators.required],
    departamentoId: [null as string | null],
    contrasena: [''],
    estado: ['ACTIVO']
  });

  constructor() {
    effect(() => {
      const data = this.initialData();
      if (data) {
        this.form.patchValue({
          nombre: data.nombre,
          apellido: data.apellido,
          correo: data.correo,
          telefono: data.telefono,
          rol: data.rol,
          departamentoId: data.departamento?.id ?? null,
          estado: data.estado
        });
        
        // Make password not required if editing
        this.form.get('contrasena')?.clearValidators();
        this.form.get('contrasena')?.updateValueAndValidity();
      } else {
        this.form.get('contrasena')?.setValidators(Validators.required);
        this.form.get('contrasena')?.updateValueAndValidity();
      }
    });
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    
    this.save.emit(this.form.getRawValue());
  }
}
