import { ChangeDetectionStrategy, Component, EventEmitter, Output, effect, input, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import type { Department } from '../../shared/models/department.models';
import type { NodePropertyUpdate, SelectedNodeInfo } from '../../shared/models/designer.models';

@Component({
  standalone: true,
  selector: 'app-property-sidebar',
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <aside class="sidebar" aria-label="Propiedades de nodo">
      <section class="panel">
        <h2>Propiedades</h2>
        <p class="caption">Selecciona un nodo para editarlo.</p>

        <div *ngIf="selectedNode(); else emptyState" class="form">
          <label class="field">
            <span>Tipo</span>
            <input [value]="selectedNode()?.type || ''" disabled />
          </label>

          <label class="field">
            <span>Nombre</span>
            <input [value]="label()" (input)="label.set($any($event.target).value)" />
          </label>

          <label class="field" *ngIf="showDepartmentField()">
            <span>Departamento</span>
            <select [value]="departmentName()" (change)="departmentName.set($any($event.target).value)">
              <option *ngFor="let department of departments(); trackBy: trackByDepartment" [value]="department.name">
                {{ department.name }}
              </option>
            </select>
          </label>

          <button type="button" class="btn-primary" (click)="save()">Aplicar cambios</button>
        </div>

        <ng-template #emptyState>
          <p class="empty">Elige un nodo en el lienzo para editar su configuración.</p>
        </ng-template>
      </section>
    </aside>
  `,
  styles: [
    `
      :host { display: block; height: 100%; min-height: 0; min-width: 0; }
      .sidebar { width: 100%; height: 100%; background: var(--surface-container-low); padding: 14px; overflow: auto; }
      .panel { min-height: 100%; background: var(--surface-container-lowest); border-radius: 14px; padding: 16px; box-shadow: 0 4px 20px color-mix(in srgb, var(--on-surface) 8%, transparent); }
      h2 { margin: 0; font-size: 1.1rem; font-family: Manrope, sans-serif; letter-spacing: -0.02em; color: var(--on-surface); }
      .caption { margin: 6px 0 12px; color: var(--on-surface-variant); font-size: 0.8rem; font-family: Inter, sans-serif; }
      .form { display: flex; flex-direction: column; gap: 10px; }
      .field { display: flex; flex-direction: column; gap: 6px; }
      .field span { color: var(--on-surface-variant); text-transform: uppercase; letter-spacing: 0.05em; font-size: 0.72rem; font-family: Inter, sans-serif; }
      input, select { border: none; border-radius: 10px; background: var(--surface-container-high); color: var(--on-surface); padding: 10px 12px; font-family: Manrope, sans-serif; }
      input:focus-visible, select:focus-visible { outline: none; box-shadow: 0 0 0 2px color-mix(in srgb, var(--primary-fixed) 55%, transparent); }
      .btn-primary { margin-top: 6px; background: linear-gradient(135deg, var(--primary), var(--primary-container)); color: var(--surface-container-lowest); border: none; border-radius: 8px; padding: 10px 14px; font-family: Inter, sans-serif; }
      .empty { color: var(--on-surface-variant); font-family: Inter, sans-serif; }
    `,
  ],
})
export class PropertySidebarComponent {
  readonly selectedNode = input<SelectedNodeInfo | null>(null);
  readonly departments = input<Department[]>([]);

  readonly label = signal('');
  readonly departmentName = signal('');

  @Output() readonly propertyUpdated = new EventEmitter<NodePropertyUpdate>();

  constructor() {
    effect(() => {
      const node = this.selectedNode();
      this.label.set(node?.label ?? '');
      this.departmentName.set(node?.departmentName ?? '');
    });
  }

  showDepartmentField(): boolean {
    const nodeType = this.selectedNode()?.type ?? '';
    return nodeType === 'ACTION' || nodeType === 'DECISION' || nodeType === 'SWIMLANE';
  }

  trackByDepartment(_: number, department: Department): string {
    return department.id;
  }

  save(): void {
    const selectedNode = this.selectedNode();
    if (!selectedNode) {
      return;
    }

    this.propertyUpdated.emit({
      id: selectedNode.id,
      label: this.label().trim(),
      departmentName: this.departmentName().trim() || selectedNode.departmentName,
    });
  }
}
