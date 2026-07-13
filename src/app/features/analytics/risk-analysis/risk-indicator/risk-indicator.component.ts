import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import type { RiskLevel } from '../../../../shared/models/analytics.models';

@Component({
  standalone: true,
  selector: 'app-risk-indicator',
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="badge" [class]="levelClass()">{{ level }}</span>
  `,
  styles: [`
    .badge {
      display: inline-flex; align-items: center; justify-content: center;
      padding: 4px 8px; border-radius: 999px; font-size: 0.72rem; font-weight: 700;
      font-family: Inter, sans-serif; text-transform: uppercase;
    }
    .badge.bajo { background: color-mix(in srgb, #137333 18%, transparent); color: #137333; }
    .badge.medio { background: color-mix(in srgb, #B06000 18%, transparent); color: #B06000; }
    .badge.alto { background: color-mix(in srgb, var(--error) 18%, transparent); color: var(--error); }
  `],
})
export class RiskIndicatorComponent {
  @Input({ required: true }) level!: RiskLevel;

  levelClass(): string {
    return this.level.toLowerCase();
  }
}
