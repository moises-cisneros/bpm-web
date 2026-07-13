import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { UserAdminService, AdminUserRecord, CreateUserRequest, UpdateUserRequest } from '../../departments/services/user-admin.service';
import { DepartmentAdminService } from '../../departments/services/department-admin.service';
import { UserFormComponent } from '../components/user-form/user-form.component';
import { Department } from '../../departments/models/department.model';

@Component({
  standalone: true,
  selector: 'app-user-form-page',
  imports: [CommonModule, UserFormComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-user-form
      [isEdit]="isEdit()"
      [saving]="saving()"
      [departments]="departments()"
      [initialData]="initialData()"
      (save)="onSave($event)"
      (cancel)="onCancel()"
    ></app-user-form>
  `,
  styles: [`
    :host { display: block; height: 100%; }
  `]
})
export class UserFormPageComponent implements OnInit {
  private readonly userService = inject(UserAdminService);
  private readonly deptService = inject(DepartmentAdminService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly isEdit = signal(false);
  readonly saving = signal(false);
  readonly departments = signal<Department[]>([]);
  readonly initialData = signal<AdminUserRecord | null>(null);

  private userId: string | null = null;

  ngOnInit(): void {
    this.deptService.getDepartments()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((items) => {
        this.departments.set(items);
      });

    const id = this.route.snapshot.paramMap.get('id');
    if (id && id !== 'new') {
      this.isEdit.set(true);
      this.userId = id;
      // In a real app, we'd fetch the user by ID. 
      // For now, if we don't have a getUser endpoint, we might have to pass state or fetch the list.
      // Let's assume we can get it from the list or an API.
      this.userService.getUsers()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe((users) => {
          const user = users.find(u => u.id === id);
          if (user) {
            this.initialData.set(user);
          }
        });
    }
  }

  onSave(payload: any): void {
    this.saving.set(true);

    if (this.isEdit() && this.userId) {
      const updatePayload: UpdateUserRequest = {
        nombre: payload.nombre,
        apellido: payload.apellido,
        correo: payload.correo,
        telefono: payload.telefono,
        contrasena: payload.contrasena || undefined,
        rol: payload.rol,
        estado: payload.estado,
        departamentoId: payload.departamentoId
      };
      this.userService.updateUser(this.userId, updatePayload).subscribe({
        next: () => this.finishSave(),
        error: () => this.saving.set(false)
      });
    } else {
      const createPayload: CreateUserRequest = {
        nombre: payload.nombre,
        apellido: payload.apellido,
        correo: payload.correo,
        telefono: payload.telefono,
        contrasena: payload.contrasena,
        rol: payload.rol,
        estado: 'ACTIVO' // Siempre activo al crear
      };
      this.userService.createUser(createPayload).subscribe({
        next: () => this.finishSave(),
        error: () => this.saving.set(false)
      });
    }
  }

  onCancel(): void {
    void this.router.navigate(['/users']);
  }

  private finishSave(): void {
    this.saving.set(false);
    void this.router.navigate(['/users']);
  }
}
