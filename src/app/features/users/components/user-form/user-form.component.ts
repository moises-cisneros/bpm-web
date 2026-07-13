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
    firstName: ['', Validators.required],
    lastName: ['', Validators.required],
    email: ['', [Validators.required, Validators.pattern('^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\\.[a-zA-Z0-9-.]+$')]],
    phone: [''],
    role: ['ROLE_FUNCIONARIO', Validators.required],
    departmentId: [null as string | null],
    password: [''],
    isActive: [true]
  });

  constructor() {
    effect(() => {
      const data = this.initialData();
      if (data) {
        this.form.patchValue({
          firstName: data.firstName,
          lastName: data.lastName,
          email: data.email,
          phone: data.phone,
          role: data.role,
          departmentId: data.department?.deptId ?? null,
          isActive: data.isActive
        });
        
        // Make password not required if editing
        this.form.get('password')?.clearValidators();
        this.form.get('password')?.updateValueAndValidity();
      } else {
        this.form.get('password')?.setValidators(Validators.required);
        this.form.get('password')?.updateValueAndValidity();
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
