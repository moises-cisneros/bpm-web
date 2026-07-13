import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-condition-expression-builder',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="condition-builder">
      <div class="conditions-head">
        <span>Generador de Expresiones (Condition Builder)</span>
      </div>
      <p class="hint">Define las condiciones para cada rama. (ej. monto > 50000).<br>El motor evaluará estas expresiones de arriba hacia abajo.</p>

      <div class="condition-row" *ngFor="let condition of conditions; let i = index; trackBy: trackByIndex">
        <input 
          [value]="condition" 
          (input)="updateCondition(i, $any($event.target).value)" 
          placeholder="ej: cliente.edad >= 18" 
        />
        <button type="button" class="danger" (click)="removeCondition(i)">X</button>
      </div>

      <button type="button" class="ghost" (click)="addCondition()">+ Agregar Condición</button>
    </div>
  `,
  styles: [`
    .condition-builder { display: flex; flex-direction: column; gap: 10px; margin-top: 10px; background: var(--surface-container-low); padding: 10px; border-radius: 8px;}
    .conditions-head { display: flex; align-items: center; justify-content: space-between; }
    .conditions-head span { color: var(--on-surface-variant); text-transform: uppercase; letter-spacing: 0.05em; font-size: 0.72rem; font-family: Inter, sans-serif; }
    .hint { margin: 0; color: var(--on-surface-variant); font-size: 0.75rem; }
    .condition-row { display: flex; gap: 8px; align-items: center; }
    input { flex: 1; border: none; border-radius: 6px; background: var(--surface-container-high); color: var(--on-surface); padding: 8px; font-family: Manrope, sans-serif; font-size: 0.8rem; }
    input:focus-visible { outline: none; box-shadow: 0 0 0 2px color-mix(in srgb, var(--primary-fixed) 55%, transparent); }
    .ghost { border: none; border-radius: 6px; padding: 6px; font-family: Inter, sans-serif; color: var(--primary); background: var(--surface-container-high); cursor: pointer; font-size: 0.75rem; align-self: flex-start;}
    .danger { border: none; border-radius: 6px; padding: 6px 10px; font-family: Inter, sans-serif; color: #ffffff; background: #b63f3f; cursor: pointer; font-size: 0.75rem;}
  `]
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
