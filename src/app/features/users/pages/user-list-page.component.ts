import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { UserAdminService, AdminUserRecord } from '../../departments/services/user-admin.service';
import { ConfirmationDialogService } from '../../../shared/components/confirmation-dialog/confirmation-dialog.service';
import { UserDeactivationModalComponent } from '../components/user-list/user-deactivation-modal.component';
import { TaskReassignmentModalComponent } from '../../departments/components/task-reassignment/task-reassignment-modal.component';
import { UserListComponent } from '../components/user-list/user-list.component';

@Component({
  standalone: true,
  selector: 'app-user-list-page',
  imports: [CommonModule, UserListComponent, UserDeactivationModalComponent, TaskReassignmentModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-user-list
      [users]="users()"
      [loading]="loading()"
      (create)="onCreate()"
      (edit)="onEdit($event)"
      (deactivate)="initiateDeactivation($event)"
      (reactivate)="reactivateUser($event)"
    ></app-user-list>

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
    :host { display: block; height: 100%; }
  `]
})
export class UserListPageComponent implements OnInit {
  private readonly userService = inject(UserAdminService);
  private readonly dialogService = inject(ConfirmationDialogService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);

  readonly users = signal<AdminUserRecord[]>([]);
  readonly loading = signal(true);

  readonly selectedUser = signal<AdminUserRecord | null>(null);
  readonly deactivationModalOpen = signal(false);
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
          { id: '1', nombre: 'Ana', apellido: 'Gomez', correo: 'ana@flowgov.com', telefono: '12345678', departamento: { id: 'd1', nombre: 'RRHH' }, rol: 'Administrador', estado: 'ACTIVO', pendingTasksCount: 0 },
          { id: '2', nombre: 'Luis', apellido: 'Perez', correo: 'luis@flowgov.com', telefono: '87654321', departamento: { id: 'd2', nombre: 'IT' }, rol: 'Funcionario', estado: 'ACTIVO', pendingTasksCount: 3 },
          { id: '3', nombre: 'Maria', apellido: 'Rojas', correo: 'maria@flowgov.com', telefono: '11111111', departamento: { id: 'd1', nombre: 'RRHH' }, rol: 'Funcionario', estado: 'INACTIVO', pendingTasksCount: 0 }
        ]);
        this.loading.set(false);
      }
    });
  }

  onCreate(): void {
    void this.router.navigate(['/users/new']);
  }

  onEdit(user: AdminUserRecord): void {
    void this.router.navigate(['/users', user.id, 'edit']);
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
    const confirmed = await this.dialogService.confirmImpactChange(`¿Deseas reactivar al usuario ${user.nombre}?`);
    if (confirmed) {
      this.userService.reactivateUser(user.id).subscribe({
        next: () => {
          this.dialogService.toastSuccess('Usuario reactivado');
          this.loadUsers();
        },
        error: () => {
          // Si el backend restringe, podemos mostrar error
          this.dialogService.toastError('Error al reactivar usuario');
        }
      });
    }
  }

  closeModals(): void {
    this.deactivationModalOpen.set(false);
    this.reassignmentModalOpen.set(false);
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
