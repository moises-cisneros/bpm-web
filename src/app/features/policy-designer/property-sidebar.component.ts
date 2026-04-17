import { ChangeDetectionStrategy, Component, DestroyRef, EventEmitter, Output, effect, inject, input, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, debounceTime } from 'rxjs';
import type { Department } from '../../shared/models/department.models';
import type { NodePropertyUpdate, SelectedNodeInfo } from '../../shared/models/designer.models';

type ActionType = 'FORM' | 'UPLOAD_DOCUMENT' | 'REGISTER_DATA' | 'APPROVAL' | 'NOTIFICATION' | 'OTHER';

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
            <input [value]="label()" (input)="onLabelInput($any($event.target).value)" />
          </label>

          <label class="field" *ngIf="showSwimlaneDepartmentField()">
            <span>Departamento</span>
            <select [value]="departmentId()" (change)="onDepartmentChanged($any($event.target).value)">
              <option value="">Sin departamento</option>
              <option *ngFor="let department of departments(); trackBy: trackByDepartment" [value]="department.id">
                {{ department.name }}
              </option>
            </select>
          </label>

          <label class="field" *ngIf="showActionFields()">
            <span>Tipo de acción</span>
            <select [value]="actionType()" (change)="onActionTypeChanged($any($event.target).value)">
              <option *ngFor="let option of actionTypeOptions" [value]="option.value">{{ option.label }}</option>
            </select>
          </label>

          <label class="field" *ngIf="showActionFields()">
            <span>Nombre de acción</span>
            <input [value]="actionName()" (input)="onActionNameInput($any($event.target).value)" placeholder="Ej. Carga de DNI" />
          </label>

          <div class="conditions" *ngIf="showDecisionFields()">
            <div class="conditions-head">
              <span>Condiciones de salida</span>
              <button type="button" class="ghost" (click)="addCondition()">Agregar</button>
            </div>

            <div class="condition-row" *ngFor="let condition of conditions(); let i = index; trackBy: trackByIndex">
              <input [value]="condition" (input)="onConditionInput(i, $any($event.target).value)" placeholder="Ej. Aprobado" />
              <button type="button" class="danger" (click)="removeCondition(i)" [disabled]="conditions().length <= 1">Quitar</button>
            </div>
          </div>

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
      .conditions { display: flex; flex-direction: column; gap: 8px; }
      .conditions-head { display: flex; align-items: center; justify-content: space-between; }
      .conditions-head span { color: var(--on-surface-variant); text-transform: uppercase; letter-spacing: 0.05em; font-size: 0.72rem; font-family: Inter, sans-serif; }
      .condition-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; }
      .ghost { border: none; border-radius: 8px; padding: 8px 10px; font-family: Inter, sans-serif; color: var(--primary); background: var(--surface-container-high); }
      .danger { border: none; border-radius: 8px; padding: 8px 10px; font-family: Inter, sans-serif; color: #ffffff; background: #b63f3f; }
      .empty { color: var(--on-surface-variant); font-family: Inter, sans-serif; }
    `,
  ],
})
export class PropertySidebarComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly autoEmit$ = new Subject<void>();
  private suppressAutoEmit = false;
  private lastFingerprint = '';

  readonly selectedNode = input<SelectedNodeInfo | null>(null);
  readonly departments = input<Department[]>([]);

  readonly label = signal('');
  readonly departmentId = signal('');
  readonly departmentName = signal('');
  readonly actionType = signal<ActionType>('OTHER');
  readonly actionName = signal('');
  readonly conditions = signal<string[]>([]);

  readonly actionTypeOptions: Array<{ label: string; value: ActionType }> = [
    { label: 'Formulario', value: 'FORM' },
    { label: 'Documento', value: 'UPLOAD_DOCUMENT' },
    { label: 'Registro de Datos', value: 'REGISTER_DATA' },
    { label: 'Aprobación', value: 'APPROVAL' },
    { label: 'Notificación', value: 'NOTIFICATION' },
    { label: 'Otro', value: 'OTHER' },
  ];

  @Output() readonly propertyUpdated = new EventEmitter<NodePropertyUpdate>();

  constructor() {
    this.autoEmit$.pipe(
      debounceTime(350),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(() => {
      this.emitUpdate();
    });

    effect(() => {
      const node = this.selectedNode();
      this.suppressAutoEmit = true;
      this.label.set(node?.label ?? '');
      this.departmentId.set(node?.departmentId ?? '');
      this.departmentName.set(node?.departmentName ?? '');
      this.actionType.set(this.normalizeActionType(node?.actionType));
      this.actionName.set(node?.actionName ?? '');
      this.conditions.set(node?.conditions?.length ? [...node.conditions] : ['']);
      this.lastFingerprint = '';
      this.suppressAutoEmit = false;
    });
  }

  showSwimlaneDepartmentField(): boolean {
    const nodeType = this.selectedNode()?.type ?? '';
    return nodeType === 'SWIMLANE';
  }

  showActionFields(): boolean {
    return this.selectedNode()?.type === 'ACTION';
  }

  showDecisionFields(): boolean {
    return this.selectedNode()?.type === 'DECISION';
  }

  onDepartmentChanged(nextDepartmentId: string): void {
    this.departmentId.set(nextDepartmentId);
    const selected = this.departments().find((department) => department.id === nextDepartmentId);
    this.departmentName.set(selected?.name ?? '');
    this.queueAutoEmit();
  }

  onLabelInput(value: string): void {
    this.label.set(value);
    this.queueAutoEmit();
  }

  onActionTypeChanged(value: ActionType): void {
    this.actionType.set(value);
    this.queueAutoEmit();
  }

  onActionNameInput(value: string): void {
    this.actionName.set(value);
    this.queueAutoEmit();
  }

  trackByDepartment(_: number, department: Department): string {
    return department.id;
  }

  trackByIndex(index: number): number {
    return index;
  }

  addCondition(): void {
    this.conditions.update((items) => [...items, '']);
    this.queueAutoEmit();
  }

  onConditionInput(index: number, value: string): void {
    this.conditions.update((items) => items.map((item, itemIndex) => (itemIndex === index ? value : item)));
    this.queueAutoEmit();
  }

  removeCondition(index: number): void {
    this.conditions.update((items) => {
      if (items.length <= 1) {
        return items;
      }

      return items.filter((_, itemIndex) => itemIndex !== index);
    });
    this.queueAutoEmit();
  }

  save(): void {
    this.emitUpdate();
  }

  private queueAutoEmit(): void {
    if (this.suppressAutoEmit || !this.selectedNode()) {
      return;
    }

    this.autoEmit$.next();
  }

  private emitUpdate(): void {
    const selectedNode = this.selectedNode();
    if (!selectedNode) {
      return;
    }

    const type = selectedNode.type;
    const normalizedLabel = this.label().trim();
    const normalizedConditions = this.conditions()
      .map((item) => item.trim())
      .filter((item) => item.length > 0);

    const payload: NodePropertyUpdate = {
      id: selectedNode.id,
      label: normalizedLabel,
      departmentName: type === 'SWIMLANE' ? (this.departmentName().trim() || null) : undefined,
      departmentId: type === 'SWIMLANE' ? (this.departmentId().trim() || null) : undefined,
      actionType: type === 'ACTION' ? this.actionType() : null,
      actionName: type === 'ACTION' ? (this.actionName().trim() || null) : null,
      conditions: type === 'DECISION' ? normalizedConditions : null,
    };

    const fingerprint = JSON.stringify(payload);
    if (fingerprint === this.lastFingerprint) {
      return;
    }

    this.lastFingerprint = fingerprint;
    this.propertyUpdated.emit(payload);
  }

  private normalizeActionType(value: string | null | undefined): ActionType {
    const normalized = (value ?? '').trim();
    if (normalized === 'FORM' || normalized === 'UPLOAD_DOCUMENT' || normalized === 'REGISTER_DATA'
      || normalized === 'APPROVAL' || normalized === 'NOTIFICATION' || normalized === 'OTHER') {
      return normalized;
    }

    return 'OTHER';
  }
}
