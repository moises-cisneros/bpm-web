import { ChangeDetectionStrategy, Component, EventEmitter, Output, computed, effect, input, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NodePanelComponent } from './node-panel/node-panel.component';
import type { Department } from '../../../features/departments/models/department.model';
import type { DecisionType, FormSchemaField, NodePropertyUpdate, SelectedNodeInfo } from '../models/designer.model';
import { ConfirmationDialogService } from '../../../shared/components/confirmation-dialog/confirmation-dialog.service';

import { ActionFormPanelComponent } from './properties-panel/action-form/action-form-panel.component';
import { AiCommandPanelComponent } from './ai-command-panel/ai-command-panel.component';
import { SlaConfiguratorComponent } from './properties-panel/sla-configurator/sla-configurator.component';
import { DocumentPermissionDropdownComponent } from './properties-panel/document-permission-dropdown/document-permission-dropdown.component';
import { DynamicFormBuilderComponent } from './properties-panel/dynamic-form-builder/dynamic-form-builder.component';
import { ConditionExpressionBuilderComponent } from './properties-panel/condition-expression-builder/condition-expression-builder.component';

type ActionType = 'FORM' | 'UPLOAD_DOCUMENT' | 'REGISTER_DATA' | 'APPROVAL' | 'NOTIFICATION';
type DocumentPermission = 'VIEW_ONLY' | 'VIEW_EDIT' | 'FULL_ACCESS' | 'NO_ACCESS';

interface LocalNodeData {
  id: string;
  label: string;
  type: string;
  departmentId: string;
  actionType: ActionType;
  decisionType: DecisionType;
  loopCount: number | null;
  conditions: string[];
  formSchema: FormSchemaField[];
  sla_hours: number;
  document_permission: DocumentPermission;
}

@Component({
  standalone: true,
  selector: 'app-property-sidebar',
  imports: [
    CommonModule,
    NodePanelComponent,
    SlaConfiguratorComponent,
    DocumentPermissionDropdownComponent,
    DynamicFormBuilderComponent,
    ConditionExpressionBuilderComponent,
    AiCommandPanelComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <aside class="sidebar" aria-label="Propiedades de nodo">
      <section class="panel">
        <h2>Propiedades</h2>
        <p class="caption">Selecciona un nodo para editarlo.</p>

        <div *ngIf="selectedNode(); else emptyState" class="form">
          <div class="status-row">
            <span class="chip" *ngIf="isDirty()">Cambios sin aplicar</span>
            <span class="chip danger" *ngIf="requiresRiskAck()">Cambio con impacto</span>
          </div>

          <label class="field">
            <span>Nombre</span>
            <input [value]="localNodeData().label" (input)="updateLocal('label', $any($event.target).value)" />
          </label>

          <label class="field" *ngIf="showSwimlaneDepartmentField()">
            <span>Departamento</span>
            <select (change)="onDepartmentChanged($any($event.target).value)">
              <option value="" [selected]="localNodeData().departmentId === ''">Sin departamento</option>
              <option
                *ngFor="let department of departments(); trackBy: trackByDepartment"
                [value]="department.id"
                [selected]="localNodeData().departmentId === department.id"
              >{{ department.name }}</option>
            </select>
          </label>

          <div class="action-type-block" *ngIf="showActionFields()">
            <label class="field">
              <span>Tipo de accion</span>
              <select (change)="onActionTypeChanged($any($event.target).value)">
                <option
                  *ngFor="let option of actionTypeOptions"
                  [value]="option.value"
                  [selected]="localNodeData().actionType === option.value"
                >{{ option.label }}</option>
              </select>
            </label>

            <!-- SLA is shared across actions -->
            <app-sla-configurator 
              [slaHours]="localNodeData().sla_hours"
              (slaHoursChange)="updateLocalSLA($event)"
            ></app-sla-configurator>

            <!-- FORM Node Configuration -->
            <ng-container *ngIf="localNodeData().actionType === 'FORM'">
              <app-document-permission-dropdown
                [permission]="localNodeData().document_permission"
                [disabled]="false"
                (permissionChange)="updateLocalPermission($event)"
              ></app-document-permission-dropdown>

              <app-dynamic-form-builder
                [schema]="localNodeData().formSchema"
                (schemaChange)="updateLocalFormSchema($event)"
              ></app-dynamic-form-builder>
            </ng-container>

            <!-- UPLOAD_DOCUMENT Node Configuration -->
            <ng-container *ngIf="localNodeData().actionType === 'UPLOAD_DOCUMENT'">
              <app-document-permission-dropdown
                [permission]="localNodeData().document_permission"
                [disabled]="false"
                (permissionChange)="updateLocalPermission($event)"
              ></app-document-permission-dropdown>
            </ng-container>

            <!-- APPROVAL Node Configuration -->
            <ng-container *ngIf="localNodeData().actionType === 'APPROVAL'">
              <app-document-permission-dropdown
                [permission]="localNodeData().document_permission"
                [disabled]="false"
                (permissionChange)="updateLocalPermission($event)"
              ></app-document-permission-dropdown>

              <app-dynamic-form-builder
                [schema]="localNodeData().formSchema"
                (schemaChange)="updateLocalFormSchema($event)"
              ></app-dynamic-form-builder>
            </ng-container>

            <ng-container *ngIf="localNodeData().actionType === 'REGISTER_DATA'">
              <p class="hint" style="margin-top: 10px;">Esquema de registro de datos autogenerado por IA.</p>
            </ng-container>

            <ng-container *ngIf="localNodeData().actionType === 'NOTIFICATION'">
              <p class="hint" style="margin-top: 10px;">Notificaciones usarán plantillas de correo.</p>
            </ng-container>

          </div>

          <div class="decision" *ngIf="showDecisionFields()">
            <span class="section-title">Modo de decision</span>

            <label class="radio-row">
              <input
                type="radio"
                name="decisionType"
                [checked]="localNodeData().decisionType === 'CONDITIONAL'"
                (change)="onDecisionTypeChanged('CONDITIONAL')"
              />
              <span>Condicion IF/ELSE</span>
            </label>

            <label class="radio-row">
              <input
                type="radio"
                name="decisionType"
                [checked]="localNodeData().decisionType === 'LOOP'"
                (change)="onDecisionTypeChanged('LOOP')"
              />
              <span>Ciclo</span>
            </label>

            <label class="field" *ngIf="localNodeData().decisionType === 'LOOP'">
              <span>Repeticiones (loopCount)</span>
              <input
                type="number"
                min="1"
                max="100"
                step="1"
                [value]="localNodeData().loopCount ?? 1"
                (input)="onLoopCountInput($any($event.target).value)"
              />
            </label>

            <app-condition-expression-builder
              *ngIf="localNodeData().decisionType === 'CONDITIONAL'"
              [conditions]="localNodeData().conditions"
              (conditionsChange)="updateLocalConditions($event)"
            ></app-condition-expression-builder>

          </div>

          <div *ngIf="validationErrors().length > 0" class="validation-errors" style="margin-top:10px;">
            <p class="danger" style="margin: 0; padding: 6px; font-size: 0.75rem;" *ngFor="let err of validationErrors()">{{err}}</p>
          </div>

          <button
            type="button"
            class="btn-primary"
            (click)="applyChanges()"
            [disabled]="!isDirty() || validationErrors().length > 0"
            *ngIf="showSwimlaneDepartmentField() || showActionFields() || showDecisionFields()"
          >
            Aplicar cambios
          </button>

          <!-- Legacy Node Panel para JOIN, FORK, START, END, etc. -->
          <div *ngIf="showLegacyPanel()" class="legacy-panel-container">
            <app-node-panel
              [selectedNode]="selectedNode()"
              (schemaUpdated)="onLegacySchemaUpdated($event)"
            ></app-node-panel>
          </div>
        </div>

        <ng-template #emptyState>
          <p class="empty">Elige un nodo en el lienzo para editar su configuracion.</p>
        </ng-template>
      </section>

      <app-ai-command-panel
        *ngIf="!selectedNode()"
        [policyId]="policyId()"
      ></app-ai-command-panel>
    </aside>
  `,
  styles: [
    `
      :host { display: block; height: 100%; min-height: 0; min-width: 0; }
      .sidebar { width: 100%; height: 100%; background: var(--surface-container-low); padding: 14px; overflow: auto; display: flex; flex-direction: column; gap: 14px; }
      .panel { flex: 1 0 auto; background: var(--surface-container-lowest); border-radius: 14px; padding: 16px; box-shadow: 0 4px 20px color-mix(in srgb, var(--on-surface) 8%, transparent); }
      app-ai-command-panel { flex: 0 0 auto; }
      h2 { margin: 0; font-size: 1.1rem; font-family: Manrope, sans-serif; letter-spacing: -0.02em; color: var(--on-surface); }
      h3 { margin: 0; font-size: 1rem; font-family: Manrope, sans-serif; color: var(--on-surface); }
      .caption { margin: 6px 0 12px; color: var(--on-surface-variant); font-size: 0.8rem; font-family: Inter, sans-serif; }
      .hint { margin: 0; color: var(--on-surface-variant); font-size: 0.82rem; }
      .form { display: flex; flex-direction: column; gap: 10px; }
      .status-row { display:flex; align-items:center; gap: 8px; flex-wrap: wrap; }
      .chip { display:inline-flex; align-items:center; padding: 4px 10px; border-radius: 999px; background: var(--surface-container-high); color: var(--primary); font-weight: 700; font-size: 0.72rem; letter-spacing: 0.02em; }
      .chip.danger { background: color-mix(in srgb, var(--error) 12%, var(--surface-container-high)); color: var(--error); }
      .field { display: flex; flex-direction: column; gap: 6px; }
      .field span, .section-title { color: var(--on-surface-variant); text-transform: uppercase; letter-spacing: 0.05em; font-size: 0.72rem; font-family: Inter, sans-serif; }
      input, select { border: none; border-radius: 10px; background: var(--surface-container-high); color: var(--on-surface); padding: 10px 12px; font-family: Manrope, sans-serif; }
      input:focus-visible, select:focus-visible { outline: none; box-shadow: 0 0 0 2px color-mix(in srgb, var(--primary-fixed) 55%, transparent); }
      .btn-primary { margin-top: 6px; background: linear-gradient(135deg, var(--primary), var(--primary-container)); color: var(--surface-container-lowest); border: none; border-radius: 8px; padding: 10px 14px; font-family: Inter, sans-serif; }
      .btn-primary { cursor: pointer; transition: transform 60ms ease, filter 120ms ease, opacity 120ms ease; }
      .btn-primary:active { transform: translateY(1px) scale(0.99); filter: brightness(0.98); }
      .btn-primary:disabled { cursor: not-allowed; opacity: 0.55; transform: none; filter: none; }
      .danger { border: none; border-radius: 8px; padding: 8px 10px; font-family: Inter, sans-serif; color: #ffffff; background: #b63f3f; }
      .empty { color: var(--on-surface-variant); font-family: Inter, sans-serif; }
      .decision { display: flex; flex-direction: column; gap: 8px; }
      .radio-row { display: flex; align-items: center; gap: 8px; color: var(--on-surface); }
      .action-type-block { display: flex; flex-direction: column; gap: 8px; }
    `,
  ],
})
export class PropertySidebarComponent {
  readonly policyId = input.required<string>();
  readonly selectedNode = input<SelectedNodeInfo | null>(null);
  readonly departments = input<Department[]>([]);

  readonly aiBusy = input(false);
  readonly aiError = input<string | null>(null);
  readonly aiExplanation = input<string | null>(null);

  @Output() readonly propertyUpdated = new EventEmitter<NodePropertyUpdate>();
  @Output() readonly aiPrompt = new EventEmitter<string>();
  @Output() readonly aiAudioPrompt = new EventEmitter<Blob>();

  readonly localNodeData = signal<LocalNodeData>(this.emptyLocalNode());
  private readonly baselineNodeData = signal<LocalNodeData | null>(null);
  readonly acknowledgeDestructiveChange = signal(false);

  readonly actionTypeOptions: Array<{ label: string; value: ActionType }> = [
    { label: 'Formulario', value: 'FORM' },
    { label: 'Documento', value: 'UPLOAD_DOCUMENT' },
    { label: 'Registro de Datos', value: 'REGISTER_DATA' },
    { label: 'Aprobacion', value: 'APPROVAL' },
    { label: 'Notificacion', value: 'NOTIFICATION' },
  ];

  @Output() readonly propertyUpdated = new EventEmitter<NodePropertyUpdate>();
  private readonly alerts = inject(ConfirmationDialogService);

  readonly validationErrors = computed<string[]>(() => this.validateLocalNode());
  readonly isDirty = computed<boolean>(() => {
    const baseline = this.baselineNodeData();
    const current = this.localNodeData();
    if (!baseline) return false;
    const stable = (data: LocalNodeData) => ({
      id: data.id,
      type: data.type,
      label: data.label.trim(),
      departmentId: data.departmentId.trim(),
      actionType: data.actionType,
      decisionType: data.decisionType,
      loopCount: data.loopCount ?? null,
      conditions: [...(data.conditions ?? [])],
      formSchema: (data.formSchema ?? []).map((f) => ({
        fieldName: f.fieldName,
        description: f.description,
        fieldType: f.fieldType,
        required: f.required,
        options: [...(f.options ?? [])],
      })),
      sla_hours: data.sla_hours,
      document_permission: data.document_permission,
    });
    return JSON.stringify(stable(baseline)) !== JSON.stringify(stable(current));
  });

  readonly requiresRiskAck = computed<boolean>(() => {
    const baseline = this.baselineNodeData();
    const current = this.localNodeData();
    const selected = this.selectedNode();
    if (!baseline || !selected) return false;
    if (current.type === 'ACTION') {
      const actionTypeChanged = baseline.actionType !== current.actionType;
      const hadSchemaConfigured = Array.isArray(baseline.formSchema) && baseline.formSchema.length > 0;
      if (actionTypeChanged && hadSchemaConfigured) return true;
    }
    if (current.type === 'DECISION') {
      const decisionTypeChanged = baseline.decisionType !== current.decisionType;
      if (decisionTypeChanged) return true;
    }
    return false;
  });

  constructor() {
    effect(() => {
      const node = this.selectedNode();
      if (!node) {
        this.localNodeData.set(this.emptyLocalNode());
        this.baselineNodeData.set(null);
        this.acknowledgeDestructiveChange.set(false);
        return;
      }
      const decisionType = node.decisionType === 'LOOP' ? 'LOOP' : 'CONDITIONAL';
      const conditions = decisionType === 'CONDITIONAL' ? (node.conditions?.length ? node.conditions : ['SI', 'NO']) : [];
      const nextLocal: LocalNodeData = {
        id: node.id,
        type: node.type,
        label: node.label ?? '',
        departmentId: node.departmentId ?? '',
        actionType: this.normalizeActionType(node.actionType),
        decisionType,
        loopCount: decisionType === 'LOOP' ? this.normalizeLoopCount(node.loopCount) : null,
        conditions,
        formSchema: this.normalizeFormSchema(node.formSchema),
        sla_hours: node.sla_hours ?? 24,
        document_permission: this.normalizePermission((node as any)['document_permission']),
      };
      this.localNodeData.set(nextLocal);
      this.baselineNodeData.set(nextLocal);
      this.acknowledgeDestructiveChange.set(false);
    });
  }

  showSwimlaneDepartmentField(): boolean { return this.localNodeData().type === 'SWIMLANE'; }
  showActionFields(): boolean { return this.localNodeData().type === 'ACTION'; }
  showDecisionFields(): boolean { return this.localNodeData().type === 'DECISION'; }
  showLegacyPanel(): boolean {
    const type = this.localNodeData().type;
    return type !== 'ACTION' && type !== 'DECISION' && type !== 'SWIMLANE';
  }

  onDepartmentChanged(nextDepartmentId: string): void {
    const selected = this.departments().find((d) => d.id === nextDepartmentId);
    this.localNodeData.update((state) => ({ ...state, departmentId: nextDepartmentId, label: selected?.name ?? state.label }));
  }

  onActionTypeChanged(value: string): void {
    const nextType = this.normalizeActionType(value);
    this.localNodeData.update((state) => ({
      ...state,
      actionType: nextType,
      formSchema: [],
      document_permission: nextType === 'FORM' ? 'VIEW_ONLY' : 'VIEW_EDIT',
    }));
    this.acknowledgeDestructiveChange.set(false);
  }

  onDecisionTypeChanged(nextDecisionType: DecisionType): void {
    this.localNodeData.update((state) => ({
      ...state,
      decisionType: nextDecisionType,
      loopCount: nextDecisionType === 'LOOP' ? 1 : null,
      conditions: nextDecisionType === 'CONDITIONAL' ? ['SI', 'NO'] : [],
    }));
    this.acknowledgeDestructiveChange.set(false);
  }

  onLoopCountInput(rawValue: string): void {
    const parsed = Number(rawValue);
    this.localNodeData.update((state) => ({ ...state, loopCount: Number.isFinite(parsed) ? Math.max(1, Math.min(100, Math.trunc(parsed))) : 1 }));
  }

  updateLocal(key: 'label', value: string): void {
    this.localNodeData.update((state) => ({ ...state, [key]: value }));
  }

  updateLocalSLA(value: number): void {
    this.localNodeData.update((state) => ({ ...state, sla_hours: value }));
  }

  updateLocalPermission(value: string): void {
    this.localNodeData.update((state) => ({ ...state, document_permission: value as DocumentPermission }));
  }

  updateLocalFormSchema(schema: FormSchemaField[]): void {
    this.localNodeData.update((state) => ({ ...state, formSchema: schema }));
  }

  updateLocalConditions(conditions: string[]): void {
    this.localNodeData.update((state) => ({ ...state, conditions }));
  }

  async applyChanges(): Promise<void> {
    const errs = this.validationErrors();
    if (errs.length > 0) {
      await this.alerts.warnMissingData('Error de validación', errs);
      return;
    }
    const localNode = this.localNodeData();
    if (this.requiresRiskAck()) {
      const confirmed = await this.alerts.confirmImpactChange('Estás cambiando el tipo de acción o decisión de un nodo ya configurado. ¿Deseas continuar?');
      if (!confirmed) return;
    }
    const payload: NodePropertyUpdate = {
      id: localNode.id,
      label: localNode.label.trim(),
      departmentId: localNode.departmentId.trim(),
      actionType: localNode.type === 'ACTION' ? localNode.actionType : null,
      decisionType: localNode.type === 'DECISION' ? localNode.decisionType : null,
      loopCount: localNode.type === 'DECISION' && localNode.decisionType === 'LOOP' ? this.normalizeLoopCount(localNode.loopCount) : null,
      conditions: localNode.type === 'DECISION' && localNode.decisionType === 'CONDITIONAL' ? localNode.conditions : null,
      formSchema: localNode.type === 'ACTION' ? localNode.formSchema : null,
      sla_hours: localNode.type === 'ACTION' ? localNode.sla_hours : undefined,
    };
    (payload as any)['document_permission'] = localNode.type === 'ACTION' ? localNode.document_permission : undefined;

    this.propertyUpdated.emit(payload);
    this.baselineNodeData.set(localNode);
    this.acknowledgeDestructiveChange.set(false);
  }

  onLegacySchemaUpdated(schema: string): void {
    // Only used for START/END schemas or ad-hoc custom properties on generic nodes
  }

  trackByDepartment(index: number, item: Department): string { return item.id; }

  private validateLocalNode(): string[] {
    const errors: string[] = [];
    const data = this.localNodeData();
    if (!data.label?.trim()) errors.push('El nodo requiere un nombre.');
    if (data.type === 'SWIMLANE' && !data.departmentId) errors.push('Selecciona un departamento válido para la calle.');
    if (data.type === 'ACTION') {
      if (data.actionType === 'FORM' || data.actionType === 'APPROVAL') {
        if (!Array.isArray(data.formSchema) || data.formSchema.length === 0) {
          errors.push('La acción requiere al menos 1 campo en el formulario.');
        }
      }
      if (!data.sla_hours || data.sla_hours < 1) {
        errors.push('El SLA (Horas máximas) debe ser mayor o igual a 1.');
      }
    }
    if (data.type === 'DECISION') {
      if (data.decisionType === 'LOOP') {
        if (typeof data.loopCount !== 'number' || data.loopCount < 1) errors.push('El ciclo requiere un número de repeticiones mayor a 0.');
      }
      if (data.decisionType === 'CONDITIONAL') {
        if (!data.conditions || data.conditions.length < 2) errors.push('Debe haber al menos 2 ramas configuradas para la decisión.');
      }
    }
    return errors;
  }

  private emptyLocalNode(): LocalNodeData {
    return {
      id: '',
      type: '',
      label: '',
      departmentId: '',
      actionType: 'FORM',
      decisionType: 'CONDITIONAL',
      loopCount: null,
      conditions: ['SI', 'NO'],
      formSchema: [],
      sla_hours: 24,
      document_permission: 'VIEW_ONLY'
    };
  }

  private normalizeActionType(value: string | null | undefined): ActionType {
    const normalized = (value ?? '').trim().toUpperCase().replace(/[\s-]+/g, '_');
    if (['FORM', 'UPLOAD_DOCUMENT', 'REGISTER_DATA', 'APPROVAL', 'NOTIFICATION'].includes(normalized)) return normalized as ActionType;
    return 'FORM';
  }

  private normalizePermission(value: unknown): DocumentPermission {
    if (typeof value === 'string' && ['VIEW_ONLY', 'VIEW_EDIT', 'FULL_ACCESS', 'NO_ACCESS'].includes(value)) return value as DocumentPermission;
    return 'VIEW_ONLY';
  }

  private normalizeLoopCount(value: unknown): number {
    if (typeof value !== 'number' || !Number.isFinite(value)) return 1;
    return Math.max(1, Math.min(100, Math.trunc(value)));
  }

  private normalizeFormSchema(value: unknown): FormSchemaField[] {
    if (!Array.isArray(value)) return [];
    return value.map((entry) => {
      if (!entry || typeof entry !== 'object') return null;
      const candidate = entry as Record<string, unknown>;
      const fieldName = typeof candidate['fieldName'] === 'string' ? candidate['fieldName'].trim() : '';
      const description = typeof candidate['description'] === 'string' ? candidate['description'].trim() : '';
      const fieldType = typeof candidate['fieldType'] === 'string' ? candidate['fieldType'] : 'TEXT';
      const required = candidate['required'] === true;
      const options = Array.isArray(candidate['options']) ? candidate['options'] : [];
      if (!fieldName || !description) return null;
      return { fieldName, description, fieldType, required, options } as FormSchemaField;
    }).filter((entry): entry is FormSchemaField => !!entry);
  }
}
