import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Output,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import type { AnalyticsFilters } from '../../../shared/models/analytics.models';

@Component({
  standalone: true,
  selector: 'app-analytics-filters',
  imports: [CommonModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="filters" (ngSubmit)="apply()">
      <input [(ngModel)]="policyId" name="policyId" placeholder="Política (ID)" />
      <input [(ngModel)]="departmentId" name="departmentId" placeholder="Departamento (ID)" />
      <input [(ngModel)]="fromDate" name="fromDate" type="date" />
      <input [(ngModel)]="toDate" name="toDate" type="date" />
      <button type="submit">Aplicar filtros</button>
    </form>
  `,
  styles: [`
    .filters { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 8px; margin-bottom: 16px; }
    input, button {
      border: none; border-radius: 8px; padding: 8px 10px; background: var(--surface-container-high); color: var(--on-surface); font-family: Inter, sans-serif;
    }
    button { background: var(--primary); color: var(--surface-container-lowest); cursor: pointer; }
  `],
})
export class AnalyticsFiltersComponent {
  policyId = '';
  departmentId = '';
  fromDate = '';
  toDate = '';

  readonly filters = signal<AnalyticsFilters>({});

  @Output() readonly filtersChange = new EventEmitter<AnalyticsFilters>();

  apply(): void {
    const next: AnalyticsFilters = {
      policyId: this.policyId || undefined,
      departmentId: this.departmentId || undefined,
      fromDate: this.fromDate || undefined,
      toDate: this.toDate || undefined,
    };
    this.filters.set(next);
    this.filtersChange.emit(next);
  }
}
