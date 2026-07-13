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
import type { AnalyticsFilters, PriorityRecommendation } from '../../../shared/models/analytics.models';

@Component({
  standalone: true,
  selector: 'app-priority-recommendation',
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="panel">
      <h2>Trámites sugeridos para atender primero</h2>
      <ol>
        @for (item of items(); track item.processInstanceId) {
          <li>
            <strong>{{ item.policyName }}</strong>
            <span>{{ item.reason }}</span>
            <em>Score: {{ item.priorityScore }}</em>
          </li>
        }
      </ol>
    </section>
  `,
  styles: [`
    .panel { background: var(--surface-container-lowest); border-radius: 12px; padding: 14px; border: 1px solid var(--outline-variant); }
    h2 { margin: 0 0 10px; font-size: 1rem; color: var(--on-surface); font-family: Inter, sans-serif; }
    ol { margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 8px; }
    li { display: flex; flex-direction: column; gap: 2px; color: var(--on-surface); font-family: Inter, sans-serif; font-size: 0.9rem; }
    span, em { color: var(--on-surface-variant); font-size: 0.82rem; }
  `],
})
export class PriorityRecommendationComponent implements OnInit {
  private readonly analytics = inject(AnalyticsService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() filters: AnalyticsFilters = {};

  readonly items = signal<PriorityRecommendation[]>([]);

  ngOnInit(): void {
    this.analytics.getPriorityRecommendations(this.filters)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((data) => this.items.set(data));
  }
}
