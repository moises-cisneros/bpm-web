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
import type { AnalyticsFilters, BottleneckNodeMetric } from '../../../shared/models/analytics.models';

@Component({
  standalone: true,
  selector: 'app-bottleneck-chart',
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="chart">
      <h2>Tiempo promedio por nodo</h2>
      <div class="bars">
        @for (item of data(); track item.nodeId) {
          <div class="row">
            <span class="label">{{ item.nodeLabel }}</span>
            <div class="track">
              <div class="fill" [style.width.%]="barWidth(item.averageHours)"></div>
            </div>
            <span class="value">{{ item.averageHours }}h</span>
          </div>
        }
      </div>
    </section>
  `,
  styles: [`
    .chart { background: var(--surface-container-lowest); border-radius: 12px; padding: 14px; border: 1px solid var(--outline-variant); }
    h2 { margin: 0 0 12px; font-family: Inter, sans-serif; color: var(--on-surface); font-size: 1rem; }
    .bars { display: flex; flex-direction: column; gap: 8px; }
    .row { display: grid; grid-template-columns: 140px 1fr 48px; gap: 8px; align-items: center; }
    .label, .value { font-size: 0.82rem; color: var(--on-surface-variant); font-family: Inter, sans-serif; }
    .track { height: 10px; border-radius: 999px; background: var(--surface-container-high); overflow: hidden; }
    .fill { height: 100%; background: var(--primary); transition: width 200ms ease; }
  `],
})
export class BottleneckChartComponent implements OnInit {
  private readonly analytics = inject(AnalyticsService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() filters: AnalyticsFilters = {};

  readonly data = signal<BottleneckNodeMetric[]>([]);
  private maxHours = 1;

  ngOnInit(): void {
    this.analytics.getBottleneckMetrics(this.filters)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((items) => {
        this.data.set(items);
        this.maxHours = Math.max(1, ...items.map((item) => item.averageHours));
      });
  }

  barWidth(hours: number): number {
    return Math.min(100, (hours / this.maxHours) * 100);
  }
}
