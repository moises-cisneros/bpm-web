import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { UserAdminService, AdminUserRecord } from '../../departments/services/user-admin.service';
export type { AdminUserRecord };
import { ConfirmationDialogService } from '../../../shared/components/confirmation-dialog/confirmation-dialog.service';
import { UserDeactivationModalComponent } from './user-deactivation-modal.component';
import { UserEditModalComponent } from './user-edit-modal.component';
import { TaskReassignmentModalComponent } from '../../departments/components/task-reassignment/task-reassignment-modal.component';
import { UpdateUserRequest } from '../../departments/services/user-admin.service';

@Component({
  standalone: true,
  selector: 'app-user-admin',
  imports: [CommonModule, UserDeactivationModalComponent, UserEditModalComponent, TaskReassignmentModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page">
      <header>
        <h2>Gestión de Usuarios</h2>
        <button class="btn-primary" (click)="openCreateUser()">+ Nuevo Usuario</button>
      </header>

      @if (loading()) {
        <p>Cargando usuarios...</p>
      } @else {
        <table class="user-table">
          <thead>
            <tr>
              <th>Nombre</th>
              <th>Email</th>
              <th>Dpto ID</th>
              <th>Roles</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            @for (user of users(); track user.id) {
              <tr [class.inactive]="!user.active">
                <td>{{ user.name }}</td>
                <td>{{ user.email }}</td>
                <td>{{ user.departmentId }}</td>
                <td>
                  <span class="role-badge" *ngFor="let role of user.roles">{{ role }}</span>
                </td>
                <td>
                  <span class="status-badge" [class.active]="user.active">{{ user.active ? 'Activo' : 'Inactivo' }}</span>
                </td>
                <td class="actions">
                  <button class="btn-primary" style="padding: 6px 12px; font-size: 0.8rem;" (click)="initiateEdit(user)">Editar</button>
                  @if (user.active) {
                    <button class="btn-danger" (click)="initiateDeactivation(user)">Desactivar</button>
                  } @else {
                    <button class="btn-ghost" (click)="reactivateUser(user)">Reactivar</button>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
      }
    </section>

    @if (editModalOpen()) {
      <app-user-edit-modal
        [user]="selectedUser()"
        (confirm)="onEditConfirm($event)"
        (cancel)="closeModals()"
      ></app-user-edit-modal>
    }

    @if (deactivationModalOpen()) {
      <app-user-deactivation-modal
        [user]="selectedUser()"
        (confirm)="onDeactivationConfirm($event)"
        (cancel)="closeModals()"
      ></app-user-deactivation-modal>
    }

    @if (reassignmentModalOpen()) {
      <app-task-reassignment-modal
        [user]="selectedUser()"
        [deactivationReason]="pendingDeactivationReason()"
        (complete)="onReassignmentComplete()"
        (cancel)="closeModals()"
      ></app-task-reassignment-modal>
    }
  `,
  styles: [`
    .page { padding: 24px; font-family: Inter, sans-serif; background: var(--surface-container-lowest); border-radius: 12px; }
    header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
    h2 { margin: 0; color: var(--on-surface); font-family: Manrope, sans-serif; }
    .btn-primary { background: var(--primary); color: var(--surface-container-lowest); border: none; padding: 10px 16px; border-radius: 8px; cursor: pointer; }
    .btn-danger { background: var(--error); color: white; border: none; padding: 6px 12px; border-radius: 6px; cursor: pointer; }
    .btn-ghost { background: var(--surface-container-high); color: var(--on-surface); border: none; padding: 6px 12px; border-radius: 6px; cursor: pointer; }
    table { width: 100%; border-collapse: collapse; }
    th { text-align: left; padding: 12px; border-bottom: 2px solid var(--surface-container-highest); color: var(--on-surface-variant); }
    td { padding: 12px; border-bottom: 1px solid var(--surface-container-highest); color: var(--on-surface); }
    tr.inactive td { opacity: 0.6; }
    .role-badge { display: inline-block; padding: 4px 8px; border-radius: 4px; background: var(--surface-container-highest); font-size: 0.75rem; margin-right: 4px; }
    .status-badge { display: inline-block; padding: 4px 8px; border-radius: 999px; font-size: 0.75rem; background: var(--surface-container-high); color: var(--on-surface-variant); }
    .status-badge.active { background: color-mix(in srgb, #0c8f5b 15%, transparent); color: #0c8f5b; }
    .actions { display: flex; gap: 8px; }
  `]
})
export class UserAdminComponent implements OnInit {
  private readonly userService = inject(UserAdminService);
  private readonly dialogService = inject(ConfirmationDialogService);
  private readonly destroyRef = inject(DestroyRef);

  readonly users = signal<AdminUserRecord[]>([]);
  readonly loading = signal(true);

  readonly selectedUser = signal<AdminUserRecord | null>(null);
  readonly deactivationModalOpen = signal(false);
  readonly editModalOpen = signal(false);
  readonly reassignmentModalOpen = signal(false);
  readonly pendingDeactivationReason = signal('');

  ngOnInit(): void {
    this.loadUsers();
  }

  loadUsers(): void {
    this.loading.set(true);
    this.userService.getUsers().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => {
        this.users.set(data);
        this.loading.set(false);
      },
      error: () => {
        // Fallback for dev if no API
        this.users.set([
          { id: '1', name: 'Ana Gomez', email: 'ana@flowgov.com', departmentId: 'd1', roles: ['ROLE_ADMINISTRADOR'], active: true, pendingTasksCount: 0 },
          { id: '2', name: 'Luis Perez', email: 'luis@flowgov.com', departmentId: 'd2', roles: ['ROLE_FUNCIONARIO'], active: true, pendingTasksCount: 3 },
          { id: '3', name: 'Maria Rojas', email: 'maria@flowgov.com', departmentId: 'd1', roles: ['ROLE_FUNCIONARIO'], active: false, pendingTasksCount: 0 }
        ]);
        this.loading.set(false);
      }
    });
  }

  openCreateUser(): void {
    this.dialogService.toastSuccess('Funcionalidad de creación en construcción');
  }

  initiateEdit(user: AdminUserRecord): void {
    this.selectedUser.set(user);
    this.editModalOpen.set(true);
  }

  onEditConfirm(payload: UpdateUserRequest): void {
    const user = this.selectedUser();
    if (!user) return;

    this.userService.updateUser(user.id, payload).subscribe({
      next: () => {
        this.dialogService.toastSuccess('Usuario actualizado correctamente');
        this.closeModals();
        this.loadUsers();
      },
      error: () => this.dialogService.toastError('Error al actualizar el usuario')
    });
  }

  initiateDeactivation(user: AdminUserRecord): void {
    this.selectedUser.set(user);
    this.deactivationModalOpen.set(true);
  }

  onDeactivationConfirm(reason: string): void {
    this.pendingDeactivationReason.set(reason);
    this.deactivationModalOpen.set(false);

    const user = this.selectedUser();
    if (!user) return;

    if (user.pendingTasksCount > 0) {
      this.reassignmentModalOpen.set(true);
    } else {
      this.executeDeactivation(user, reason);
    }
  }

  onReassignmentComplete(): void {
    this.closeModals();
    this.loadUsers();
    this.dialogService.toastSuccess('Usuario desactivado y tareas reasignadas exitosamente');
  }

  async reactivateUser(user: AdminUserRecord): Promise<void> {
    const confirmed = await this.dialogService.confirmImpactChange(`¿Deseas reactivar al usuario ${user.name}?`);
    if (confirmed) {
      this.userService.reactivateUser(user.id).subscribe({
        next: () => {
          this.dialogService.toastSuccess('Usuario reactivado');
          this.loadUsers();
        },
        error: () => this.dialogService.toastError('Error al reactivar usuario')
      });
    }
  }

  closeModals(): void {
    this.deactivationModalOpen.set(false);
    this.reassignmentModalOpen.set(false);
    this.editModalOpen.set(false);
    this.selectedUser.set(null);
    this.pendingDeactivationReason.set('');
  }

  private executeDeactivation(user: AdminUserRecord, reason: string): void {
    this.userService.deactivateUser(user.id, reason).subscribe({
      next: () => {
        this.dialogService.toastSuccess('Usuario desactivado exitosamente');
        this.loadUsers();
      },
      error: () => this.dialogService.toastError('Error al desactivar usuario')
    });
  }
}

