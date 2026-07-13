import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { PoliciesService } from '../policies/services/policies.service';
import type { DepartmentStatus } from '../../shared/models/dashboard.models';

@Component({
  standalone: true,
  selector: 'app-dashboard',
  imports: [CommonModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="dashboard">
      <h2>Inicio</h2>
      <p>Centro de control operativo para navegación y monitoreo en vivo.</p>

      <section class="quick-grid">
        <a routerLink="/policies" class="quick-card">
          <h3>Políticas</h3>
          <p>Diseña, edita y publica flujos con SLA.</p>
        </a>
        <a routerLink="/kpi" class="quick-card">
          <h3>KPIs</h3>
          <p>Monitorea tareas vencidas y aplica reasignaciones.</p>
        </a>
      </section>

      <section class="monitor">
        <div class="monitor-head">
          <h3>Monitor de Departamentos en Vivo</h3>
          <button type="button" class="ghost" (click)="load()">Actualizar</button>
        </div>

        <div class="dept-grid">
          <article class="dept-card" *ngFor="let dept of departments(); trackBy: trackByDepartment">
            <button type="button" class="dept-toggle" (click)="toggleDepartment(dept.departmentId)">
              <span class="dot" [style.background]="dept.colorCode || '#6f87a8'"></span>
              <strong>{{ dept.departmentName }}</strong>
              <small>{{ countAssigned(dept) }} asignados</small>
            </button>

            <div class="users" *ngIf="isExpanded(dept.departmentId)">
              <div class="user-row" *ngFor="let user of dept.users; trackBy: trackByUser">
                <span>{{ user.fullName || user.email }}</span>
                <span class="badge" [class.active]="user.assigned">
                  {{ user.assigned ? 'ASSIGNED' : 'LIBRE' }}
                </span>
              </div>
              <p *ngIf="dept.users.length === 0">Sin funcionarios registrados en este departamento.</p>
            </div>
          </article>
        </div>
      </section>
    </section>
  `,
  styles: [
    `
      .dashboard { min-height: calc(100vh - 24px); border-radius: 14px; padding: 22px; background: var(--surface-container-low); display: grid; gap: 14px; }
      h2 { margin: 0; font-size: 1.5rem; font-family: Manrope, sans-serif; letter-spacing: -0.02em; color: var(--on-surface); }
      p { margin: 0; color: var(--on-surface-variant); font-family: Inter, sans-serif; }
      .quick-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
      .quick-card { text-decoration: none; background: var(--surface-container-lowest); border-radius: 14px; padding: 14px; color: inherit; border: 1px solid var(--outline-variant); display: grid; gap: 6px; }
      .quick-card h3 { margin: 0; font-family: Manrope, sans-serif; color: var(--on-surface); }
      .monitor { background: var(--surface-container-lowest); border-radius: 14px; padding: 14px; display: grid; gap: 10px; }
      .monitor-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
      .monitor-head h3 { margin: 0; color: var(--on-surface); font-family: Manrope, sans-serif; }
      .ghost { border: none; border-radius: 8px; padding: 8px 10px; font-family: Inter, sans-serif; color: var(--primary); background: var(--surface-container-high); cursor: pointer; }
      .dept-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 10px; }
      .dept-card { border: 1px solid var(--outline-variant); border-radius: 12px; overflow: hidden; background: var(--surface); }
      .dept-toggle { width: 100%; border: none; background: transparent; display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 8px; padding: 10px 12px; cursor: pointer; }
      .dot { width: 12px; height: 12px; border-radius: 999px; }
      .dept-toggle strong { color: var(--on-surface); text-align: left; }
      .dept-toggle small { color: var(--on-surface-variant); }
      .users { border-top: 1px solid var(--outline-variant); padding: 8px 12px; display: grid; gap: 6px; }
      .user-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
      .badge { border-radius: 999px; padding: 3px 8px; font-size: 11px; font-weight: 700; background: var(--surface-container-high); color: var(--on-surface-variant); }
      .badge.active { background: color-mix(in srgb, #0c8f5b 16%, var(--surface-container-high)); color: #0c8f5b; }
    `,
  ],
})
export class HomeComponent implements OnInit {
  private readonly policies = inject(PoliciesService);
  readonly departments = signal<DepartmentStatus[]>([]);
  readonly expanded = signal<Record<string, boolean>>({});

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    const data = await firstValueFrom(this.policies.getDepartmentsStatus());
    this.departments.set(data);
  }

  toggleDepartment(departmentId: string): void {
    this.expanded.update((state) => ({
      ...state,
      [departmentId]: !state[departmentId],
    }));
  }

  isExpanded(departmentId: string): boolean {
    return this.expanded()[departmentId] === true;
  }

  countAssigned(dept: DepartmentStatus): number {
    return dept.users.filter((user) => user.assigned).length;
  }

  trackByDepartment(_: number, dept: DepartmentStatus): string {
    return dept.departmentId;
  }

  trackByUser(_: number, user: DepartmentStatus['users'][number]): string {
    return user.userId || user.email;
  }
}
