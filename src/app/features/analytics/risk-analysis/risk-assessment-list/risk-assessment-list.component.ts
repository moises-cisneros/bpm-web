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
import { AnalyticsService } from '../../../../core/api/analytics.service';
import { RiskIndicatorComponent } from '../risk-indicator/risk-indicator.component';
import type { AnalyticsFilters, ProcessRiskAssessment } from '../../../../shared/models/analytics.models';

@Component({
  standalone: true,
  selector: 'app-risk-assessment-list',
  imports: [CommonModule, RiskIndicatorComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="panel">
      <h2>Indicadores de riesgo ML</h2>
      <ul>
        @for (item of items(); track item.processInstanceId) {
          <li>
            <span>{{ item.policyName }}</span>
            <app-risk-indicator [level]="item.riskLevel"></app-risk-indicator>
          </li>
        }
      </ul>
    </section>
  `,
  styles: [`
    .panel { background: var(--surface-container-lowest); border-radius: 12px; padding: 14px; border: 1px solid var(--outline-variant); }
    h2 { margin: 0 0 10px; font-size: 1rem; font-family: Inter, sans-serif; color: var(--on-surface); }
    ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
    li { display: flex; justify-content: space-between; align-items: center; color: var(--on-surface); font-family: Inter, sans-serif; }
  `],
})
export class RiskAssessmentListComponent implements OnInit {
  private readonly analytics = inject(AnalyticsService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() filters: AnalyticsFilters = {};

  readonly items = signal<ProcessRiskAssessment[]>([]);

  ngOnInit(): void {
    this.analytics.getRiskAssessments(this.filters)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((data) => this.items.set(data));
  }
}
