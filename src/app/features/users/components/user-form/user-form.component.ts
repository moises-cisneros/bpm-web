import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router, ActivatedRoute, RouterModule } from '@angular/router';
import { UserService } from '../../services/user.service';
import { UserRole } from '../../models/user.model';
import { DepartmentAdminService } from '../../../departments/services/department-admin.service';

@Component({
  selector: 'app-user-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  template: `
    <div class="p-6 max-w-3xl mx-auto">
      <div class="mb-6">
        <h1 class="text-2xl font-bold text-gray-800 dark:text-white">{{ isEditing ? 'Editar Usuario' : 'Nuevo Funcionario' }}</h1>
      </div>

      <div class="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
        <form [formGroup]="userForm" (ngSubmit)="onSubmit()">
          
          <div class="grid grid-cols-1 gap-6 mb-6">
            <div>
              <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Nombre Completo</label>
              <input type="text" formControlName="fullName" class="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white">
            </div>

            <div>
              <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Email</label>
              <input type="email" formControlName="email" [readonly]="isEditing" class="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white" [ngClass]="{'bg-gray-100 dark:bg-gray-600': isEditing}">
            </div>

            <div>
              <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Contraseña {{ isEditing ? '(Dejar en blanco para mantener actual)' : '' }}</label>
              <input type="password" formControlName="password" class="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white">
            </div>

            <div>
              <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Roles</label>
              <div class="flex space-x-4">
                <label class="inline-flex items-center">
                  <input type="checkbox" formControlName="roleFuncionario" class="rounded text-blue-600">
                  <span class="ml-2 text-gray-700 dark:text-gray-300">FUNCIONARIO</span>
                </label>
                <label class="inline-flex items-center">
                  <input type="checkbox" formControlName="roleAdmin" class="rounded text-blue-600">
                  <span class="ml-2 text-gray-700 dark:text-gray-300">ADMINISTRADOR</span>
                </label>
              </div>
            </div>

            <div>
              <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Departamentos Asignados</label>
              <select multiple formControlName="departmentIds" class="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white min-h-[120px]">
                <option *ngFor="let dept of availableDepartments" [value]="dept.id">
                  {{ dept.name }}
                </option>
              </select>
              <p class="text-xs text-gray-500 mt-1">Mantén presionado Ctrl (o Cmd) para seleccionar múltiples.</p>
            </div>
          </div>

          <div class="flex justify-end space-x-3 border-t dark:border-gray-700 pt-4">
            <button type="button" routerLink="/admin/users" class="px-4 py-2 border border-gray-300 rounded shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 dark:bg-gray-700 dark:text-white dark:border-gray-600 dark:hover:bg-gray-600">
              Cancelar
            </button>
            <button type="submit" [disabled]="userForm.invalid" class="px-4 py-2 border border-transparent rounded shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50">
              Guardar
            </button>
          </div>
        </form>
      </div>
    </div>
  `
})
export class UserFormComponent implements OnInit {
  private fb = inject(FormBuilder);
  private userService = inject(UserService);
  private deptService = inject(DepartmentAdminService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  userForm: FormGroup;
  isEditing = false;
  userId: string | null = null;
  availableDepartments: any[] = [];

  constructor() {
    this.userForm = this.fb.group({
      fullName: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      password: [''],
      roleFuncionario: [true],
      roleAdmin: [false],
      departmentIds: [[]]
    });
  }

  ngOnInit(): void {
    this.loadDepartments();
    
    this.userId = this.route.snapshot.paramMap.get('id');
    if (this.userId) {
      this.isEditing = true;
      this.loadUser(this.userId);
    } else {
      this.userForm.get('password')?.setValidators(Validators.required);
      this.userForm.get('password')?.updateValueAndValidity();
    }
  }

  loadDepartments(): void {
    this.deptService.getDepartments().subscribe(depts => {
      this.availableDepartments = depts;
    });
  }

  loadUser(id: string): void {
    this.userService.getUserById(id).subscribe(user => {
      this.userForm.patchValue({
        fullName: user.fullName,
        email: user.email,
        roleFuncionario: user.roles.includes(UserRole.FUNCIONARIO),
        roleAdmin: user.roles.includes(UserRole.ADMIN),
        departmentIds: user.departmentIds || []
      });
    });
  }

  onSubmit(): void {
    if (this.userForm.invalid) return;

    const formVal = this.userForm.value;
    const roles: UserRole[] = [];
    if (formVal.roleFuncionario) roles.push(UserRole.FUNCIONARIO);
    if (formVal.roleAdmin) roles.push(UserRole.ADMIN);

    const payload = {
      fullName: formVal.fullName,
      email: formVal.email,
      roles: roles,
      departmentIds: formVal.departmentIds || [],
      password: formVal.password
    };

    if (this.isEditing) {
      delete (payload as any).email; // don't update email
      if (!payload.password) {
        delete (payload as any).password;
      }
      this.userService.updateUser(this.userId!, payload).subscribe(() => {
        this.router.navigate(['/admin/users']);
      });
    } else {
      this.userService.createUser(payload as any).subscribe(() => {
        this.router.navigate(['/admin/users']);
      });
    }
  }
}
