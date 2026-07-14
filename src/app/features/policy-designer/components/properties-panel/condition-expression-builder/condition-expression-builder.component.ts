import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-condition-expression-builder',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './condition-expression-builder.component.html',
  styleUrl: './condition-expression-builder.component.scss'
})
export class ConditionExpressionBuilderComponent {
  @Input() conditions: string[] = [''];
  @Output() readonly conditionsChange = new EventEmitter<string[]>();

  updateCondition(index: number, value: string): void {
    const next = [...this.conditions];
    next[index] = value;
    this.conditionsChange.emit(next);
  }

  addCondition(): void {
    const next = [...this.conditions, ''];
    this.conditionsChange.emit(next);
  }

  removeCondition(index: number): void {
    const next = this.conditions.filter((_, i) => i !== index);
    this.conditionsChange.emit(next.length ? next : ['']);
  }

  trackByIndex(index: number): number {
    return index;
  }
}
