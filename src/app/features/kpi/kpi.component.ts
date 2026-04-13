import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  standalone: true,
  selector: 'app-kpi',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="view">
      <h2>KPI</h2>
      <p>Vista de indicadores disponible en próximas iteraciones.</p>
    </section>
  `,
  styles: [
    `
      .view { min-height: calc(100vh - 24px); border-radius: 14px; padding: 22px; background: var(--surface-container-low); }
      h2 { margin: 0; font-size: 1.3rem; font-family: Manrope, sans-serif; color: var(--on-surface); }
      p { margin-top: 8px; color: var(--on-surface-variant); font-family: Inter, sans-serif; }
    `,
  ],
})
export class KpiComponent {}
