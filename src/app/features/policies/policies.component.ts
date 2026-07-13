import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { PoliciesService } from './services/policies.service';
import { UserAdminService, type AdminUserRecord } from '../../features/departments/services/user-admin.service';
import type { PolicySummary } from '../../features/policies/models/policy.model';

@Component({
  standalone: true,
  selector: 'app-policies-dashboard',
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="dashboard-shell">
      <header class="topbar">
        <div>
          <h2>Gestión de Políticas</h2>
          <p>Administra borradores y publicadas desde un solo tablero.</p>
        </div>

        <button type="button" class="btn-primary" (click)="openCreateDialog()">+ Nueva Política</button>
      </header>

      <nav class="tabs" aria-label="Estados de política">
        <button type="button" [class.active]="activeTab() === 'DRAFT'" (click)="setTab('DRAFT')">Mis Borradores</button>
        <button type="button" [class.active]="activeTab() === 'PUBLISHED'" (click)="setTab('PUBLISHED')">Mis Publicadas</button>
        <button type="button" [class.active]="activeTab() === 'SHARED'" (click)="setTab('SHARED')">Compartidas</button>
      </nav>

      <p class="feedback" *ngIf="loading()">Cargando políticas...</p>
      <p class="feedback error" *ngIf="error()">{{ error() }}</p>

      <section class="cards" *ngIf="!loading()">
        <article class="card" *ngFor="let policy of activePolicies(); trackBy: trackByPolicyId">
          <div class="card-head">
            <div>
              <h3>{{ policy.name }}</h3>
              <p>{{ policy.description || 'Sin descripción' }}</p>
            </div>

            <div class="menu-anchor">
              <button
                type="button"
                class="dots"
                aria-label="Acciones"
                (click)="toggleMenu(policy.id)"
              >
                &#8942;
              </button>

              <div class="menu" *ngIf="menuPolicyId() === policy.id">
                <button type="button" (click)="openEditDialog(policy)" *ngIf="policy.status === 'DRAFT'">Editar Política</button>
                <button type="button" (click)="openCollaboratorsDialog(policy)" *ngIf="policy.status === 'DRAFT'">Colaboradores</button>
                <button type="button" class="danger" (click)="deletePolicy(policy)" *ngIf="policy.status === 'DRAFT'">Eliminar Política</button>
                <button type="button" (click)="clonePolicy(policy)" *ngIf="policy.status === 'PUBLISHED'">Crear Nueva Versión</button>
              </div>
            </div>
          </div>

          <div class="meta-row">
            <span class="chip">{{ policy.status }}</span>
            <span *ngIf="policy.updatedAt">Actualizada: {{ policy.updatedAt | date:'short' }}</span>
          </div>

          <button type="button" class="btn-open" (click)="openCanvas(policy.id)">Abrir Lienzo</button>
        </article>

        <article class="empty" *ngIf="activePolicies().length === 0">
          <h3>Sin políticas en esta pestaña</h3>
          <p>Crea una nueva política o cambia de pestaña para ver otros estados.</p>
        </article>
      </section>

      <div class="dialog-backdrop" *ngIf="dialogOpen()" (click)="closeDialog()"></div>
      <section class="dialog" *ngIf="dialogOpen()" role="dialog" aria-modal="true">
        <h3>{{ dialogMode() === 'create' ? 'Nueva Política' : 'Editar Política' }}</h3>

        <label>
          <span>Nombre</span>
          <input [value]="dialogName()" (input)="dialogName.set($any($event.target).value)" maxlength="120" />
        </label>

        <label>
          <span>Descripción</span>
          <textarea [value]="dialogDescription()" (input)="dialogDescription.set($any($event.target).value)"></textarea>
        </label>

        <p class="feedback error" *ngIf="dialogError()">{{ dialogError() }}</p>

        <div class="dialog-actions">
          <button type="button" class="ghost" (click)="closeDialog()">Cancelar</button>
          <button type="button" class="btn-primary" [disabled]="savingDialog()" (click)="saveDialog()">
            {{ savingDialog() ? 'Guardando...' : 'Guardar' }}
          </button>
        </div>
      </section>

      <div class="dialog-backdrop" *ngIf="collaboratorsDialogOpen()" (click)="closeCollaboratorsDialog()"></div>
      <section class="dialog" *ngIf="collaboratorsDialogOpen()" role="dialog" aria-modal="true">
        <h3>Colaboradores ({{ collaboratorsPolicyName() }})</h3>
        
        <p class="feedback" *ngIf="loadingAdmins()">Cargando administradores...</p>
        <p class="feedback error" *ngIf="collaboratorsError()">{{ collaboratorsError() }}</p>

        <label *ngIf="!loadingAdmins()">
          <span>Selecciona un administrador:</span>
          <select [value]="selectedAdminId()" (change)="selectedAdminId.set($any($event.target).value)">
            <option value="">-- Seleccionar --</option>
            <option *ngFor="let admin of adminUsers()" [value]="admin.id">
              {{ admin.firstName }} {{ admin.lastName }} ({{ admin.email }})
            </option>
          </select>
        </label>

        <div class="dialog-actions" *ngIf="!loadingAdmins()">
          <button type="button" class="ghost" (click)="closeCollaboratorsDialog()">Cerrar</button>
          <button type="button" class="btn-primary" [disabled]="savingDialog() || !selectedAdminId()" (click)="saveCollaborator()">
            {{ savingDialog() ? 'Invitando...' : 'Invitar' }}
          </button>
        </div>
      </section>
    </section>
  `,
  styles: [
    `
      .dashboard-shell { min-height: calc(100vh - 24px); border-radius: 14px; padding: 22px; background: var(--surface-container-low); display: flex; flex-direction: column; gap: 16px; position: relative; }
      .topbar { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
      h2 { margin: 0; font-size: 1.45rem; font-family: Manrope, sans-serif; color: var(--on-surface); }
      p, span { color: var(--on-surface-variant); font-family: Inter, sans-serif; }
      .btn-primary, .btn-open, .ghost { border: none; border-radius: 10px; padding: 10px 14px; font-family: Inter, sans-serif; cursor: pointer; }
      .btn-primary { background: linear-gradient(135deg, var(--primary), var(--primary-container)); color: var(--surface-container-lowest); }
      .btn-open { width: fit-content; background: var(--primary); color: var(--surface-container-lowest); }
      .ghost { background: var(--surface-container-high); color: var(--on-surface); }
      .btn-primary:disabled, .btn-open:disabled, .ghost:disabled, .menu button:disabled { opacity: 0.6; cursor: not-allowed; }

      .tabs { display: inline-flex; background: var(--surface-container-high); border-radius: 12px; padding: 4px; width: fit-content; }
      .tabs button { border: none; border-radius: 10px; padding: 8px 14px; background: transparent; color: var(--on-surface-variant); font-family: Inter, sans-serif; cursor: pointer; }
      .tabs button.active { background: var(--surface-container-lowest); color: var(--on-surface); font-weight: 600; }

      .cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 14px; }
      .card { background: var(--surface-container-lowest); border-radius: 14px; padding: 14px; display: flex; flex-direction: column; gap: 14px; box-shadow: 0 6px 20px color-mix(in srgb, var(--on-surface) 8%, transparent); }
      .card h3 { margin: 0; font-family: Manrope, sans-serif; color: var(--on-surface); font-size: 1.05rem; }
      .card p { margin: 5px 0 0; font-size: 0.88rem; }
      .card-head { display: flex; justify-content: space-between; gap: 12px; }
      .meta-row { display: flex; justify-content: space-between; gap: 8px; align-items: center; font-size: 0.8rem; }
      .chip { border-radius: 999px; padding: 4px 10px; background: var(--surface-container-high); color: var(--primary); font-weight: 600; }

      .menu-anchor { position: relative; }
      .dots { width: 36px; height: 36px; border-radius: 999px; border: none; background: var(--surface-container-high); color: var(--on-surface); font-size: 20px; line-height: 1; cursor: pointer; }
      .menu { position: absolute; top: 40px; right: 0; display: flex; flex-direction: column; gap: 6px; background: var(--surface-container-lowest); border-radius: 10px; padding: 8px; min-width: 220px; box-shadow: 0 10px 28px color-mix(in srgb, var(--on-surface) 14%, transparent); z-index: 4; }
      .menu button { text-align: left; border: none; background: transparent; border-radius: 8px; padding: 8px 10px; font-family: Inter, sans-serif; color: var(--on-surface); cursor: pointer; }
      .menu button:hover:not(:disabled) { background: var(--surface-container-high); }
      .menu button.danger { color: var(--error); }

      .empty { grid-column: 1 / -1; border-radius: 12px; padding: 18px; background: var(--surface-container-lowest); }
      .empty h3 { margin: 0; font-family: Manrope, sans-serif; color: var(--on-surface); }
      .empty p { margin-top: 6px; }
      .feedback { margin: 0; }
      .feedback.error { color: var(--error); }

      .dialog-backdrop { position: fixed; inset: 0; background: color-mix(in srgb, var(--on-surface) 34%, transparent); }
      .dialog { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); width: min(92vw, 520px); background: var(--surface-container-lowest); border-radius: 16px; padding: 18px; display: flex; flex-direction: column; gap: 12px; z-index: 5; }
      .dialog h3 { margin: 0; font-family: Manrope, sans-serif; color: var(--on-surface); }
      label { display: flex; flex-direction: column; gap: 6px; }
      input, textarea { border: none; border-radius: 10px; background: var(--surface-container-high); padding: 10px 12px; color: var(--on-surface); font-family: Inter, sans-serif; }
      textarea { min-height: 100px; resize: vertical; }
      select { border: none; border-radius: 10px; background: var(--surface-container-high); padding: 10px 12px; color: var(--on-surface); font-family: Inter, sans-serif; cursor: pointer; }
      .dialog-actions { display: flex; justify-content: flex-end; gap: 10px; }

      @media (max-width: 900px) {
        .topbar { flex-direction: column; align-items: stretch; }
        .btn-primary { width: 100%; }
      }
    `,
  ],
})
export class PoliciesDashboardComponent {
  private readonly router = inject(Router);
  private readonly policiesService = inject(PoliciesService);
  private readonly userAdminService = inject(UserAdminService);

  readonly myPolicies = signal<PolicySummary[]>([]);
  readonly sharedPolicies = signal<PolicySummary[]>([]);
  readonly activeTab = signal<'DRAFT' | 'PUBLISHED' | 'SHARED'>('DRAFT');
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly menuPolicyId = signal<string | null>(null);

  readonly dialogOpen = signal(false);
  readonly dialogMode = signal<'create' | 'edit'>('create');
  readonly dialogPolicyId = signal<string | null>(null);
  readonly dialogName = signal('');
  readonly dialogDescription = signal('');
  readonly dialogError = signal<string | null>(null);
  readonly savingDialog = signal(false);

  readonly collaboratorsDialogOpen = signal(false);
  readonly collaboratorsPolicyId = signal<string | null>(null);
  readonly collaboratorsPolicyName = signal('');
  readonly collaboratorsError = signal<string | null>(null);
  readonly adminUsers = signal<AdminUserRecord[]>([]);
  readonly selectedAdminId = signal('');
  readonly loadingAdmins = signal(false);

  readonly activePolicies = computed(() => {
    if (this.activeTab() === 'SHARED') {
      return this.sharedPolicies();
    }
    return this.myPolicies().filter((policy) => policy.status === this.activeTab());
  });

  constructor() {
    void this.loadPolicies();
  }

  trackByPolicyId(_index: number, policy: PolicySummary): string {
    return policy.id;
  }

  setTab(tab: 'DRAFT' | 'PUBLISHED' | 'SHARED'): void {
    this.activeTab.set(tab);
    this.menuPolicyId.set(null);
  }

  toggleMenu(policyId: string): void {
    this.menuPolicyId.set(this.menuPolicyId() === policyId ? null : policyId);
  }

  async openCanvas(policyId: string): Promise<void> {
    await this.router.navigate(['/policies', policyId, 'editor']);
  }

  openCreateDialog(): void {
    this.dialogMode.set('create');
    this.dialogPolicyId.set(null);
    this.dialogName.set('');
    this.dialogDescription.set('');
    this.dialogError.set(null);
    this.dialogOpen.set(true);
  }

  openEditDialog(policy: PolicySummary): void {
    this.menuPolicyId.set(null);
    this.dialogMode.set('edit');
    this.dialogPolicyId.set(policy.id);
    this.dialogName.set(policy.name);
    this.dialogDescription.set(policy.description ?? '');
    this.dialogError.set(null);
    this.dialogOpen.set(true);
  }

  closeDialog(): void {
    this.dialogOpen.set(false);
  }

  async saveDialog(): Promise<void> {
    const name = this.dialogName().trim();
    if (!name) {
      this.dialogError.set('El nombre de la política es obligatorio.');
      return;
    }

    this.savingDialog.set(true);
    this.dialogError.set(null);

    try {
      if (this.dialogMode() === 'create') {
        const created = await firstValueFrom(this.policiesService.createPolicy({
          name,
        }));

        const description = this.dialogDescription().trim();
        if (created?.id && description) {
          await firstValueFrom(this.policiesService.updatePolicyMetadata(created.id, {
            description,
          }));
        }
      } else {
        const policyId = this.dialogPolicyId();
        if (!policyId) {
          throw new Error('No hay política seleccionada para editar.');
        }

        await firstValueFrom(this.policiesService.updatePolicyMetadata(policyId, {
          name,
          description: this.dialogDescription().trim() || undefined,
        }));
      }

      this.closeDialog();
      await this.loadPolicies();
    } catch (error) {
      this.dialogError.set(this.readableError(error, 'No fue posible guardar la política.'));
    } finally {
      this.savingDialog.set(false);
    }
  }

  async deletePolicy(policy: PolicySummary): Promise<void> {
    this.menuPolicyId.set(null);
    const accepted = window.confirm(`¿Eliminar la política "${policy.name}"? Esta acción no se puede deshacer.`);
    if (!accepted) {
      return;
    }

    this.loading.set(true);
    this.error.set(null);

    try {
      await firstValueFrom(this.policiesService.deletePolicy(policy.id));
      await this.loadPolicies();
    } catch (error) {
      this.error.set(this.readableError(error, 'No fue posible eliminar la política.'));
      this.loading.set(false);
    }
  }

  async clonePolicy(policy: PolicySummary): Promise<void> {
    this.menuPolicyId.set(null);
    if (!window.confirm(`¿Crear una nueva versión (DRAFT) a partir de "${policy.name}"?`)) {
      return;
    }
    
    this.loading.set(true);
    this.error.set(null);
    try {
      await firstValueFrom(this.policiesService.clonePolicy(policy.id));
      await this.loadPolicies();
      this.setTab('DRAFT');
    } catch (error) {
      this.error.set(this.readableError(error, 'No fue posible clonar la política.'));
      this.loading.set(false);
    }
  }

  async openCollaboratorsDialog(policy: PolicySummary): Promise<void> {
    this.menuPolicyId.set(null);
    this.collaboratorsPolicyId.set(policy.id);
    this.collaboratorsPolicyName.set(policy.name);
    this.selectedAdminId.set('');
    this.collaboratorsError.set(null);
    this.collaboratorsDialogOpen.set(true);
    this.loadingAdmins.set(true);

    try {
      const users = await firstValueFrom(this.userAdminService.getUsers());
      // Filter by role ADMINISTRADOR or ROLE_ADMIN and active
      const admins = users.filter((u) => (u.role === 'ADMINISTRADOR' || u.role === 'ROLE_ADMIN') && u.isActive);
      this.adminUsers.set(admins);
    } catch (error) {
      this.collaboratorsError.set(this.readableError(error, 'Error al cargar administradores.'));
    } finally {
      this.loadingAdmins.set(false);
    }
  }

  closeCollaboratorsDialog(): void {
    this.collaboratorsDialogOpen.set(false);
  }

  async saveCollaborator(): Promise<void> {
    const policyId = this.collaboratorsPolicyId();
    const userId = this.selectedAdminId();
    if (!policyId || !userId) return;

    this.savingDialog.set(true);
    this.collaboratorsError.set(null);

    try {
      await firstValueFrom(this.policiesService.updateCollaborators(policyId, { userId }));
      this.closeCollaboratorsDialog();
      window.alert('Colaborador invitado exitosamente.');
    } catch (error) {
      this.collaboratorsError.set(this.readableError(error, 'No fue posible invitar al colaborador.'));
    } finally {
      this.savingDialog.set(false);
    }
  }

  private async loadPolicies(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);

    try {
      const [mine, shared] = await Promise.all([
        firstValueFrom(this.policiesService.getMyPolicies()),
        firstValueFrom(this.policiesService.getSharedPolicies()),
      ]);

      this.myPolicies.set(mine);
      this.sharedPolicies.set(shared);
    } catch (error) {
      this.error.set(this.readableError(error, 'No se pudieron cargar las políticas.'));
    } finally {
      this.loading.set(false);
    }
  }

  private readableError(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse) {
      const detail = (error.error && typeof error.error === 'object' && 'detail' in error.error)
        ? String((error.error as { detail?: unknown }).detail ?? '')
        : '';

      return detail || `HTTP ${error.status}: ${error.message}`;
    }

    if (error instanceof Error && error.message) {
      return error.message;
    }

    return fallback;
  }
}

export { PoliciesDashboardComponent as PoliciesComponent };
