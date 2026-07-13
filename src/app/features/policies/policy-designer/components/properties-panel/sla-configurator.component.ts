import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-sla-configurator',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label class="field">
      <span>SLA (Horas máximas para completar)</span>
      <input type="number" min="1" [value]="slaHours" (input)="onInput($any($event.target).value)" />
    </label>
  `,
  styles: [`
    .field { display: flex; flex-direction: column; gap: 6px; }
    .field span { color: var(--on-surface-variant); text-transform: uppercase; letter-spacing: 0.05em; font-size: 0.72rem; font-family: Inter, sans-serif; }
    input { border: none; border-radius: 10px; background: var(--surface-container-high); color: var(--on-surface); padding: 10px 12px; font-family: Manrope, sans-serif; }
    input:focus-visible { outline: none; box-shadow: 0 0 0 2px color-mix(in srgb, var(--primary-fixed) 55%, transparent); }
  `]
})
export class SlaConfiguratorComponent {
  @Input() slaHours: number = 24;
  @Output() readonly slaHoursChange = new EventEmitter<number>();

  onInput(value: string): void {
    const parsed = Number(value);
    const validValue = Number.isFinite(parsed) ? Math.max(1, Math.trunc(parsed)) : 24;
    this.slaHoursChange.emit(validValue);
  }
}
