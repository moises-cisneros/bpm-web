import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  standalone: true,
  selector: 'app-dashboard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="dashboard">
      <h2>Inicio</h2>
      <p>Bienvenido al panel BPM. Selecciona una opción del menú lateral para continuar.</p>
    </section>
  `,
  styles: [
    `
      .dashboard { min-height: calc(100vh - 24px); border-radius: 14px; padding: 22px; background: var(--surface-container-low); }
      h2 { margin: 0; font-size: 1.5rem; font-family: Manrope, sans-serif; letter-spacing: -0.02em; color: var(--on-surface); }
      p { margin-top: 8px; color: var(--on-surface-variant); font-family: Inter, sans-serif; }
    `,
  ],
})
export class DashboardComponent {}
