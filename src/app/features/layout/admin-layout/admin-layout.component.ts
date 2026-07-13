import { ChangeDetectionStrategy, Component, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink, RouterLinkActive, RouterOutlet, NavigationEnd } from '@angular/router';
import { LucideChartColumnBig, LucideFileText, LucideHouse, LucideLogOut, LucidePanelLeftClose, LucidePanelLeftOpen, LucideUsers, LucideHistory, LucideLampDesk, LucideChartColumn, LucideFileChartColumnIncreasing, LucideContactRound } from '@lucide/angular';
import { AuthService } from '../../../core/auth/auth.service';
import { filter } from 'rxjs/operators';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Component({
  standalone: true,
  selector: 'app-admin-layout',
  imports: [
    CommonModule,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    LucideHouse,
    LucideFileText,
    LucideChartColumnBig,
    LucideLogOut,
    LucidePanelLeftClose,
    LucidePanelLeftOpen,
    LucideUsers,
    LucideChartColumn,
    LucideFileChartColumnIncreasing,
    LucideHistory,
    LucideLampDesk,
    LucideContactRound
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="layout-root" [class.sidebar-collapsed]="isSidebarCollapsed()" [class.hide-sidebar]="isEditorRoute()">
      <aside class="sidebar glass-panel" *ngIf="!isEditorRoute()">
        <div class="brand">
          <button
            type="button"
            class="collapse-btn"
            (click)="toggleSidebar()"
            [attr.title]="isSidebarCollapsed() ? 'Expandir menú principal' : 'Contraer menú principal'"
            [attr.aria-label]="isSidebarCollapsed() ? 'Expandir menú principal' : 'Contraer menú principal'"
          >
            <svg *ngIf="!isSidebarCollapsed()" lucidePanelLeftClose aria-hidden="true"></svg>
            <svg *ngIf="isSidebarCollapsed()" lucidePanelLeftOpen aria-hidden="true"></svg>
          </button>
          <h1>BPM Architect</h1>
          <p *ngIf="!isSidebarCollapsed()">Panel Administrativo</p>
        </div>

        <nav class="menu" aria-label="Navegación principal">
          <a
            routerLink="/home"
            routerLinkActive="active"
            [routerLinkActiveOptions]="{ exact: true }"
            [attr.title]="isSidebarCollapsed() ? 'Inicio' : null"
          >
            <svg lucideHouse aria-hidden="true"></svg>
            <span *ngIf="!isSidebarCollapsed()">Inicio</span>
          </a>
          <a
            routerLink="/policies"
            routerLinkActive="active"
            [attr.title]="isSidebarCollapsed() ? 'Políticas' : null"
          >
            <svg lucideFileText aria-hidden="true"></svg>
            <span *ngIf="!isSidebarCollapsed()">Políticas</span>
          </a>
          <a
            routerLink="/kpi"
            routerLinkActive="active"
            [attr.title]="isSidebarCollapsed() ? 'KPI' : null"
          >
            <svg lucideChartColumnBig aria-hidden="true"></svg>
            <span *ngIf="!isSidebarCollapsed()">KPI</span>
          </a>
          <a
            routerLink="/departments"
            routerLinkActive="active"
            [attr.title]="isSidebarCollapsed() ? 'Departamentos' : null"
          >
            <svg lucideLampDesk aria-hidden="true"></svg>
            <span *ngIf="!isSidebarCollapsed()">Departamentos</span>
          </a>
          <a
            routerLink="/users"
            routerLinkActive="active"
            [attr.title]="isSidebarCollapsed() ? 'Funcionarios' : null"
          >
            <svg lucideUsers aria-hidden="true"></svg>
            <span *ngIf="!isSidebarCollapsed()">Funcionarios</span>
          </a>
          <a
            routerLink="/customers"
            routerLinkActive="active"
            [attr.title]="isSidebarCollapsed() ? 'Clientes' : null"
          >
            <svg lucideContactRound aria-hidden="true"></svg>
            <span *ngIf="!isSidebarCollapsed()">Clientes</span>
          </a>
          <a
            routerLink="/analytics"
            routerLinkActive="active"
            [attr.title]="isSidebarCollapsed() ? 'Analíticas' : null"
          >
            <svg lucideChartColumn aria-hidden="true"></svg>
            <span *ngIf="!isSidebarCollapsed()">Analíticas</span>
          </a>
          <a
            routerLink="/reports"
            routerLinkActive="active"
            [attr.title]="isSidebarCollapsed() ? 'Reportes' : null"
          >
            <svg lucideFileChartColumnIncreasing aria-hidden="true"></svg>
            <span *ngIf="!isSidebarCollapsed()">Reportes</span>
          </a>
          <a
            routerLink="/audit"
            routerLinkActive="active"
            [attr.title]="isSidebarCollapsed() ? 'Auditoría' : null"
          >
            <svg lucideHistory aria-hidden="true"></svg>
            <span *ngIf="!isSidebarCollapsed()">Auditoría</span>
          </a>
          <button type="button" (click)="logout()" [attr.title]="isSidebarCollapsed() ? 'Cerrar Sesión' : null">
            <svg lucideLogOut aria-hidden="true"></svg>
            <span *ngIf="!isSidebarCollapsed()">Cerrar Sesión</span>
          </button>
        </nav>
      </aside>

      <section class="content" [class.full-width]="isEditorRoute()">
        <router-outlet></router-outlet>
      </section>
    </main>
  `,
  styles: [
    `
      .layout-root { min-height: 100vh; display: grid; grid-template-columns: 260px minmax(0, 1fr); background: var(--surface); transition: grid-template-columns 180ms ease; }
      .layout-root.sidebar-collapsed { grid-template-columns: 84px minmax(0, 1fr); }
      .layout-root.hide-sidebar { grid-template-columns: 1fr; }
      .sidebar { padding: 18px; background: color-mix(in srgb, var(--surface-variant) 80%, transparent); backdrop-filter: blur(24px); box-shadow: 0 8px 32px color-mix(in srgb, var(--on-surface) 12%, transparent); display: flex; flex-direction: column; gap: 18px; }
      .brand { display: flex; flex-direction: column; gap: 6px; }
      .collapse-btn { width: 36px; height: 36px; border: none; border-radius: 10px; background: var(--surface-container-lowest); color: var(--on-surface); display: inline-flex; align-items: center; justify-content: center; cursor: pointer; }
      .collapse-btn svg { width: 18px; height: 18px; }
      .brand h1 { margin: 0; font-family: Manrope, sans-serif; letter-spacing: -0.02em; font-size: 1.15rem; color: var(--on-surface); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .brand p { margin: 6px 0 0; color: var(--on-surface-variant); font-family: Inter, sans-serif; font-size: 0.82rem; }
      .menu { display: flex; flex-direction: column; gap: 8px; }
      .menu a, .menu button { text-align: left; padding: 10px 12px; border-radius: 10px; border: none; background: var(--surface-container-lowest); color: var(--on-surface); text-decoration: none; font-family: Inter, sans-serif; cursor: pointer; display: inline-flex; align-items: center; gap: 10px; }
      .menu a svg, .menu button svg { width: 18px; height: 18px; flex: 0 0 auto; }
      .menu a.active { background: var(--surface-container-high); color: var(--primary); font-weight: 600; }
      .layout-root.sidebar-collapsed .sidebar { padding: 18px 10px; }
      .layout-root.sidebar-collapsed .brand h1 { display: none; }
      .layout-root.sidebar-collapsed .menu a,
      .layout-root.sidebar-collapsed .menu button { justify-content: center; padding: 10px; }
      .content { background: var(--surface); padding: 12px; }
      .content.full-width { padding: 0; }

      @media (max-width: 900px) {
        .layout-root { grid-template-columns: 1fr; }
        .sidebar { border-radius: 0; }
      }
    `,
  ],
})
export class AdminLayoutComponent {
  private static readonly SIDEBAR_STATE_KEY = 'main_sidebar_collapsed';

  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly isSidebarCollapsed = signal(this.readSidebarState());
  readonly isEditorRoute = signal(false);

  constructor() {
    // Check initial route
    this.isEditorRoute.set(this.router.url.includes('/editor'));
    // Listen to route changes
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      takeUntilDestroyed()
    ).subscribe((event) => {
      this.isEditorRoute.set(event.urlAfterRedirects.includes('/editor'));
    });
  }

  async logout(): Promise<void> {
    this.auth.logout();
    await this.router.navigate(['/login']);
  }

  toggleSidebar(): void {
    const next = !this.isSidebarCollapsed();
    this.isSidebarCollapsed.set(next);
    this.persistSidebarState(next);
  }

  private readSidebarState(): boolean {
    if (typeof localStorage === 'undefined') {
      return false;
    }

    return localStorage.getItem(AdminLayoutComponent.SIDEBAR_STATE_KEY) === 'true';
  }

  private persistSidebarState(value: boolean): void {
    if (typeof localStorage === 'undefined') {
      return;
    }

    localStorage.setItem(AdminLayoutComponent.SIDEBAR_STATE_KEY, value ? 'true' : 'false');
  }
}
