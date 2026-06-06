import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Input,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AnalyticsService } from '../../../core/api/analytics.service';
import type { AnalyticsFilters, KpiMetrics } from '../../../shared/models/analytics.models';

@Component({
  standalone: true,
  selector: 'app-kpi-overview',
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="kpi-grid">
      <article class="card">
        <h3>Trámites activos</h3>
        <p>{{ metrics()?.activeProcesses ?? 0 }}</p>
      </article>
      <article class="card">
        <h3>Tiempo promedio (h)</h3>
        <p>{{ metrics()?.averageCompletionHours ?? 0 }}</p>
      </article>
      <article class="card">
        <h3>Completados este mes</h3>
        <p>{{ metrics()?.completedThisMonth ?? 0 }}</p>
      </article>
      <article class="card">
        <h3>Tareas vencidas</h3>
        <p>{{ metrics()?.overdueTasks ?? 0 }}</p>
      </article>
    </section>
  `,
  styles: [`
    .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; }
    .card { background: var(--surface-container-lowest); border-radius: 12px; padding: 14px; border: 1px solid var(--outline-variant); }
    h3 { margin: 0 0 8px; font-size: 0.85rem; color: var(--on-surface-variant); font-family: Inter, sans-serif; }
    p { margin: 0; font-size: 1.6rem; font-weight: 700; color: var(--on-surface); font-family: Inter, sans-serif; }
  `],
})
export class KpiOverviewComponent implements OnInit {
  private readonly analytics = inject(AnalyticsService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() filters: AnalyticsFilters = {};

  readonly metrics = signal<KpiMetrics | null>(null);

  ngOnInit(): void {
    this.analytics.getKpiOverview(this.filters)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((data) => this.metrics.set(data));
  }
}
