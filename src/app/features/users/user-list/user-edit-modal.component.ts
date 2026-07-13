import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, signal, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AdminUserRecord } from './user-admin.component';
import { DepartmentAdminService } from '../../departments/services/department-admin.service';
import { Department } from '../../../features/departments/models/department.model';
import { UpdateUserRequest } from '../../departments/services/user-admin.service';

@Component({
  standalone: true,
  selector: 'app-user-edit-modal',
  imports: [CommonModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="modal-backdrop" (click)="cancel.emit()"></div>
    <div class="modal-content" role="dialog" aria-modal="true">
      <h3>Editar Usuario</h3>
      <p class="description">Modifica los roles y el departamento de <strong>{{ user?.name }}</strong>.</p>

      <div class="field">
        <span>Nombre</span>
        <input type="text" [(ngModel)]="fullName" placeholder="Nombre completo" />
      </div>

      <div class="field">
        <span>Roles</span>
        <label class="checkbox-label">
          <input type="checkbox" [checked]="hasRole('ROLE_ADMINISTRADOR')" (change)="toggleRole('ROLE_ADMINISTRADOR')" />
          Administrador
        </label>
        <label class="checkbox-label">
          <input type="checkbox" [checked]="hasRole('ROLE_FUNCIONARIO')" (change)="toggleRole('ROLE_FUNCIONARIO')" />
          Funcionario
        </label>
      </div>

      <div class="field">
        <span>Departamento</span>
        <select [(ngModel)]="selectedDeptId">
          <option [ngValue]="null">-- Selecciona un departamento --</option>
          @for (dept of departments(); track dept.id) {
            <option [ngValue]="dept.id">{{ dept.name }}</option>
          }
        </select>
      </div>

      <div class="actions">
        <button class="btn-ghost" (click)="cancel.emit()">Cancelar</button>
        <button class="btn-primary" [disabled]="!isValid()" (click)="onConfirm()">Guardar</button>
      </div>
    </div>
  `,
  styles: [`
    .modal-backdrop { position: fixed; inset: 0; background: rgba(0,0,0,0.4); z-index: 50; }
    .modal-content {
      position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%);
      background: var(--surface-container-lowest); border-radius: 12px; padding: 24px;
      width: 400px; max-width: 90vw; z-index: 51; box-shadow: 0 4px 24px rgba(0,0,0,0.2);
      font-family: Inter, sans-serif;
    }
    h3 { margin: 0 0 12px; font-family: Manrope, sans-serif; }
    .description { color: var(--on-surface-variant); font-size: 0.9rem; margin-bottom: 20px; line-height: 1.5; }
    .field { display: flex; flex-direction: column; gap: 8px; margin-bottom: 20px; }
    .field span { font-size: 0.8rem; font-weight: 600; color: var(--on-surface-variant); }
    input[type="text"], select { 
      padding: 10px; border-radius: 8px; border: 1px solid var(--surface-container-highest);
      background: var(--surface-container-lowest); color: var(--on-surface); font-family: Inter, sans-serif;
    }
    .checkbox-label { display: flex; align-items: center; gap: 8px; font-size: 0.9rem; color: var(--on-surface); cursor: pointer; }
    .actions { display: flex; justify-content: flex-end; gap: 12px; margin-top: 24px; }
    .btn-ghost { padding: 8px 16px; border-radius: 8px; border: none; background: transparent; color: var(--on-surface); cursor: pointer; }
    .btn-primary { padding: 8px 16px; border-radius: 8px; border: none; background: var(--primary); color: white; cursor: pointer; font-weight: bold; }
    .btn-primary:disabled { opacity: 0.5; cursor: not-allowed; }
  `]
})
export class UserEditModalComponent implements OnInit {
  @Input({ required: true }) user!: AdminUserRecord | null;
  @Output() confirm = new EventEmitter<UpdateUserRequest>();
  @Output() cancel = new EventEmitter<void>();

  private readonly deptService = inject(DepartmentAdminService);

  readonly departments = signal<Department[]>([]);

  fullName = signal('');
  roles = signal<string[]>([]);
  selectedDeptId = signal<string | null>(null);

  ngOnInit() {
    this.deptService.getDepartments().subscribe({
      next: (depts) => this.departments.set(depts),
      error: () => {
        // Fallback
        this.departments.set([
          { id: 'd1', name: 'Soporte', description: '', color_code: '' },
          { id: 'd2', name: 'Operaciones', description: '', color_code: '' }
        ]);
      }
    });

    if (this.user) {
      this.fullName.set(this.user.name);
      this.roles.set([...this.user.roles]);
      this.selectedDeptId.set(this.user.departmentId);
    }
  }

  hasRole(role: string): boolean {
    return this.roles().includes(role);
  }

  toggleRole(role: string): void {
    const current = this.roles();
    if (current.includes(role)) {
      this.roles.set(current.filter(r => r !== role));
    } else {
      this.roles.set([...current, role]);
    }
  }

  isValid(): boolean {
    return this.fullName().trim().length > 0 && this.roles().length > 0 && this.selectedDeptId() !== null;
  }

  onConfirm(): void {
    if (!this.isValid()) return;

    const dept = this.departments().find(d => d.id === this.selectedDeptId());

    this.confirm.emit({
      fullName: this.fullName(),
      roles: this.roles(),
      departments: dept ? [{ deptId: dept.id, name: dept.name }] : []
    });
  }
}
