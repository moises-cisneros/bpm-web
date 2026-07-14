import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-sla-configurator',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './sla-configurator.component.html',
  styleUrl: './sla-configurator.component.scss'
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
