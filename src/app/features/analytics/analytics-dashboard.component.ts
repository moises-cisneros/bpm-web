import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { KpiOverviewComponent } from './kpi-overview/kpi-overview.component';
import { BottleneckChartComponent } from './bottleneck-chart/bottleneck-chart.component';
import { AnalyticsFiltersComponent } from './analytics-filters/analytics-filters.component';
import { PriorityRecommendationComponent } from './priority-recommendation/priority-recommendation.component';
import { RiskAssessmentListComponent } from './risk-analysis/risk-assessment-list/risk-assessment-list.component';
import type { AnalyticsFilters } from '../../shared/models/analytics.models';

@Component({
  standalone: true,
  selector: 'app-analytics-dashboard',
  imports: [
    CommonModule,
    KpiOverviewComponent,
    BottleneckChartComponent,
    AnalyticsFiltersComponent,
    PriorityRecommendationComponent,
    RiskAssessmentListComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page">
      <h1>Dashboard analítico</h1>
      <app-analytics-filters (filtersChange)="onFiltersChange($event)"></app-analytics-filters>
      <app-kpi-overview [filters]="filters()"></app-kpi-overview>
      <app-bottleneck-chart [filters]="filters()"></app-bottleneck-chart>
      <app-priority-recommendation [filters]="filters()"></app-priority-recommendation>
      <app-risk-assessment-list [filters]="filters()"></app-risk-assessment-list>
    </section>
  `,
  styles: [`
    .page { padding: 16px; display: flex; flex-direction: column; gap: 16px; font-family: Inter, sans-serif; }
    h1 { margin: 0; color: var(--on-surface); }
  `],
})
export class AnalyticsDashboardComponent {
  readonly filters = signal<AnalyticsFilters>({});

  onFiltersChange(filters: AnalyticsFilters): void {
    this.filters.set(filters);
  }
}
