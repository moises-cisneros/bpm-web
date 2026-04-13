import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  standalone: true,
  selector: 'app-admin-layout',
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="layout-root">
      <aside class="sidebar glass-panel">
        <div class="brand">
          <h1>BPM Architect</h1>
          <p>Panel Administrativo</p>
        </div>

        <nav class="menu" aria-label="Navegación principal">
          <a routerLink="/dashboard" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">Inicio</a>
          <a routerLink="/policies" routerLinkActive="active">Políticas</a>
          <a routerLink="/kpi" routerLinkActive="active">KPI</a>
          <button type="button" (click)="logout()">Cerrar Sesión</button>
        </nav>
      </aside>

      <section class="content">
        <router-outlet></router-outlet>
      </section>
    </main>
  `,
  styles: [
    `
      .layout-root { min-height: 100vh; display: grid; grid-template-columns: 260px minmax(0, 1fr); background: var(--surface); }
      .sidebar { padding: 18px; background: color-mix(in srgb, var(--surface-variant) 80%, transparent); backdrop-filter: blur(24px); box-shadow: 0 8px 32px color-mix(in srgb, var(--on-surface) 12%, transparent); display: flex; flex-direction: column; gap: 18px; }
      .brand h1 { margin: 0; font-family: Manrope, sans-serif; letter-spacing: -0.02em; font-size: 1.15rem; color: var(--on-surface); }
      .brand p { margin: 6px 0 0; color: var(--on-surface-variant); font-family: Inter, sans-serif; font-size: 0.82rem; }
      .menu { display: flex; flex-direction: column; gap: 8px; }
      .menu a, .menu button { text-align: left; padding: 10px 12px; border-radius: 10px; border: none; background: var(--surface-container-lowest); color: var(--on-surface); text-decoration: none; font-family: Inter, sans-serif; cursor: pointer; }
      .menu a.active { background: var(--surface-container-high); color: var(--primary); font-weight: 600; }
      .content { background: var(--surface); padding: 12px; }

      @media (max-width: 900px) {
        .layout-root { grid-template-columns: 1fr; }
        .sidebar { border-radius: 0; }
      }
    `,
  ],
})
export class AdminLayoutComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  async logout(): Promise<void> {
    this.auth.logout();
    await this.router.navigate(['/login']);
  }
}
