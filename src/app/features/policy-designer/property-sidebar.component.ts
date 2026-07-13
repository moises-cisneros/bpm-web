import { ChangeDetectionStrategy, Component, EventEmitter, Output, computed, effect, input, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NodePanelComponent } from './node-panel/node-panel.component';
import type { Department } from '../../shared/models/department.models';
import type { DecisionType, FormFieldType, FormSchemaField, NodePropertyUpdate, SelectedNodeInfo } from '../../shared/models/designer.models';
import { ConfirmationDialogService } from '../../shared/components/confirmation-dialog/confirmation-dialog.service';

type ActionType = 'FORM' | 'UPLOAD_DOCUMENT' | 'REGISTER_DATA' | 'APPROVAL' | 'NOTIFICATION';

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
}

interface FormBuilderItem {
  fieldName: string;
  description: string;
  fieldType: FormFieldType;
  required: boolean;
  optionsText: string;
}

@Component({
  standalone: true,
  selector: 'app-property-sidebar',
  imports: [CommonModule, NodePanelComponent],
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

            <label class="field">
              <span>SLA (Horas máximas para completar)</span>
              <input type="number" min="1" [value]="localNodeData().sla_hours" (input)="updateLocalSLA($any($event.target).value)" />
            </label>

            <div class="action-status-row">
              <span class="config-badge" [class.configured]="localNodeData().formSchema.length > 0">
                {{ localNodeData().formSchema.length > 0 ? '✓ Configurado (' + localNodeData().formSchema.length + ' campos)' : '⚠ Sin configurar' }}
              </span>
              <button type="button" class="ghost" (click)="openActionConfigModal()">
                {{ localNodeData().formSchema.length > 0 ? 'Editar configuracion' : 'Configurar ahora' }}
              </button>
            </div>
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
              <span>Condicion SI/NO</span>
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

            <p class="hint" *ngIf="localNodeData().decisionType === 'CONDITIONAL'">
              El flujo condicional fuerza exactamente 2 salidas etiquetadas SI y NO.
            </p>
          </div>

          <button
            type="button"
            class="btn-primary"
            (click)="applyChanges()"
            [disabled]="!isDirty()"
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
    </aside>

    <div class="modal-backdrop" *ngIf="actionModalOpen()" (click)="closeActionConfigModal()"></div>

    <section class="action-modal" *ngIf="actionModalOpen()" role="dialog" aria-modal="true">
      <h3>Configurador de accion</h3>
      <p class="caption">Tipo actual: <strong>{{ actionTypeLabel(currentModalActionType()) }}</strong></p>

      <div class="modal-content" *ngIf="currentModalActionType() === 'FORM'">
        <div class="conditions-head">
          <span>Campos del formulario</span>
          <button type="button" class="ghost" (click)="addFormBuilderField()">Agregar campo</button>
        </div>

        <div class="condition-row builder" *ngFor="let field of formBuilderFields(); let i = index; trackBy: trackByIndex">
          <input [value]="field.fieldName" (input)="onFormBuilderChanged(i, 'fieldName', $any($event.target).value)" placeholder="Nombre del campo" />
          <input [value]="field.description" (input)="onFormBuilderChanged(i, 'description', $any($event.target).value)" placeholder="Descripcion" />
          <select (change)="onFormBuilderChanged(i, 'fieldType', $any($event.target).value)">
            <option
              *ngFor="let option of formFieldTypeOptions"
              [value]="option"
              [selected]="field.fieldType === option"
            >{{ option }}</option>
          </select>
          <label class="checkbox-row compact">
            <input type="checkbox" [checked]="field.required" (change)="onFormBuilderRequiredChanged(i, $any($event.target).checked)" />
            <span>Requerido</span>
          </label>
          <input
            [value]="field.optionsText"
            (input)="onFormBuilderChanged(i, 'optionsText', $any($event.target).value)"
            [disabled]="!supportsOptions(field.fieldType)"
            placeholder="Opciones (coma separadas)"
          />
          <button type="button" class="danger" (click)="removeFormBuilderField(i)" [disabled]="formBuilderFields().length <= 1">Quitar</button>
        </div>
      </div>

      <div class="modal-content" *ngIf="currentModalActionType() === 'UPLOAD_DOCUMENT'">
        <label class="field">
          <span>Descripcion</span>
          <input [value]="uploadDocDescription()" (input)="uploadDocDescription.set($any($event.target).value)" />
        </label>

        <label class="field">
          <span>Extensiones permitidas</span>
          <input [value]="uploadDocFileType()" (input)="uploadDocFileType.set($any($event.target).value)" placeholder="PDF, JPG, PNG..." />
        </label>

        <label class="checkbox-row">
          <input type="checkbox" [checked]="uploadDocMultiple()" (change)="uploadDocMultiple.set($any($event.target).checked)" />
          <span>Permitir multiples archivos</span>
        </label>
      </div>

      <div class="modal-content" *ngIf="currentModalActionType() === 'REGISTER_DATA'">
        <p class="hint">Este esquema es inmutable por contrato para REGISTER_DATA. Los campos maestros se inyectan automaticamente.</p>
        <ul class="schema-preview">
          <li *ngFor="let field of registerDataSchema; trackBy: trackByFieldName">
            {{ field.fieldName }} ({{ field.fieldType }}) {{ field.required ? '— Requerido' : '' }}
          </li>
        </ul>
      </div>

      <div class="modal-content" *ngIf="currentModalActionType() === 'APPROVAL'">
        <label class="field">
          <span>Instruccion</span>
          <input [value]="approvalInstruction()" (input)="approvalInstruction.set($any($event.target).value)" placeholder="Ej. Aprobado por supervisor" />
        </label>

        <label class="field">
          <span>Modo de aprobacion</span>
          <select (change)="approvalMode.set($any($event.target).value)">
            <option value="CHECKBOX" [selected]="approvalMode() === 'CHECKBOX'">Checkbox</option>
            <option value="DROPDOWN" [selected]="approvalMode() === 'DROPDOWN'">Dropdown SI/NO</option>
          </select>
        </label>

        <label class="checkbox-row">
          <input type="checkbox" [checked]="approvalRequireComment()" (change)="approvalRequireComment.set($any($event.target).checked)" />
          <span>Comentario obligatorio para rechazos</span>
        </label>
      </div>

      <div class="modal-content" *ngIf="currentModalActionType() === 'NOTIFICATION'">
        <label class="field">
          <span>Template ID</span>
          <input
            type="number"
            min="1"
            step="1"
            [value]="notificationTemplateId()"
            (input)="notificationTemplateId.set($any($event.target).value)"
          />
        </label>

        <label class="field">
          <span>Destinatario</span>
          <select (change)="notificationRecipient.set($any($event.target).value)">
            <option value="CLIENT" [selected]="notificationRecipient() === 'CLIENT'">Cliente</option>
            <option value="FUNCIONARIO" [selected]="notificationRecipient() === 'FUNCIONARIO'">Funcionario</option>
          </select>
        </label>

        <label class="field">
          <span>Canal</span>
          <select (change)="notificationChannel.set($any($event.target).value)">
            <option value="EMAIL" [selected]="notificationChannel() === 'EMAIL'">Email</option>
            <option value="PUSH" [selected]="notificationChannel() === 'PUSH'">Push</option>
            <option value="SMS" [selected]="notificationChannel() === 'SMS'">SMS</option>
          </select>
        </label>

        <label class="field">
          <span>Asunto</span>
          <input [value]="notificationSubject()" (input)="notificationSubject.set($any($event.target).value)" />
        </label>

        <label class="field">
          <span>Mensaje</span>
          <input [value]="notificationMessage()" (input)="notificationMessage.set($any($event.target).value)" />
        </label>
      </div>

      <div class="modal-footer">
        <button type="button" class="ghost" (click)="closeActionConfigModal()">Cancelar</button>
        <button type="button" class="btn-primary" (click)="applyActionConfig()">Guardar configuracion</button>
      </div>
    </section>
  `,
  styles: [
    `
      :host { display: block; height: 100%; min-height: 0; min-width: 0; }
      .sidebar { width: 100%; height: 100%; background: var(--surface-container-low); padding: 14px; overflow: auto; }
      .panel { min-height: 100%; background: var(--surface-container-lowest); border-radius: 14px; padding: 16px; box-shadow: 0 4px 20px color-mix(in srgb, var(--on-surface) 8%, transparent); }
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
      .ghost { border: none; border-radius: 8px; padding: 8px 10px; font-family: Inter, sans-serif; color: var(--primary); background: var(--surface-container-high); }
      .danger { border: none; border-radius: 8px; padding: 8px 10px; font-family: Inter, sans-serif; color: #ffffff; background: #b63f3f; }
      .empty { color: var(--on-surface-variant); font-family: Inter, sans-serif; }

      .decision { display: flex; flex-direction: column; gap: 8px; }
      .radio-row, .checkbox-row { display: flex; align-items: center; gap: 8px; color: var(--on-surface); }
      .checkbox-row.compact { gap: 4px; font-size: 0.82rem; }

      .action-type-block { display: flex; flex-direction: column; gap: 8px; }
      .action-status-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
      .config-badge { display: inline-flex; align-items: center; padding: 4px 10px; border-radius: 999px; font-size: 0.72rem; font-weight: 700; letter-spacing: 0.02em; background: color-mix(in srgb, var(--error) 12%, var(--surface-container-high)); color: var(--error); transition: background 200ms, color 200ms; }
      .config-badge.configured { background: color-mix(in srgb, #0c8f5b 12%, var(--surface-container-high)); color: #0c8f5b; }

      .modal-backdrop { position: fixed; inset: 0; background: color-mix(in srgb, var(--on-surface) 32%, transparent); z-index: 12; }
      .action-modal {
        position: fixed;
        left: 50%;
        top: 50%;
        transform: translate(-50%, -50%);
        width: min(94vw, 900px);
        max-height: min(84vh, 760px);
        overflow: auto;
        background: var(--surface-container-lowest);
        border-radius: 14px;
        padding: 16px;
        z-index: 13;
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .modal-content { display: flex; flex-direction: column; gap: 10px; }
      .modal-footer { display: flex; justify-content: flex-end; gap: 10px; }
      .conditions-head { display: flex; align-items: center; justify-content: space-between; }
      .conditions-head span { color: var(--on-surface-variant); text-transform: uppercase; letter-spacing: 0.05em; font-size: 0.72rem; font-family: Inter, sans-serif; }
      .condition-row.builder { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)) auto minmax(0, 1fr) auto; gap: 8px; align-items: center; }
      .schema-preview { margin: 0; padding-left: 20px; color: var(--on-surface); display: flex; flex-direction: column; gap: 6px; }

      @media (max-width: 900px) {
        .condition-row.builder { grid-template-columns: 1fr; }
      }
    `,
  ],
})
export class PropertySidebarComponent {
  readonly selectedNode = input<SelectedNodeInfo | null>(null);
  readonly departments = input<Department[]>([]);

  readonly actionModalOpen = signal(false);
  /** Fuente de verdad explícita del tipo que el modal está configurando.
   *  Se setea al abrir el modal para desacoplar el render del modal
   *  del ciclo de actualización de localNodeData. */
  readonly currentModalActionType = signal<ActionType>('FORM');
  readonly localNodeData = signal<LocalNodeData>(this.emptyLocalNode());
  private readonly baselineNodeData = signal<LocalNodeData | null>(null);
  // Kept as state but UX is handled via SweetAlert2 confirmations.
  readonly acknowledgeDestructiveChange = signal(false);

  readonly formBuilderFields = signal<FormBuilderItem[]>([{ fieldName: '', description: '', fieldType: 'TEXT', required: false, optionsText: '' }]);
  readonly uploadDocDescription = signal('');
  readonly uploadDocFileType = signal('');
  readonly uploadDocMultiple = signal(false);
  readonly approvalInstruction = signal('');
  readonly approvalMode = signal<'CHECKBOX' | 'DROPDOWN'>('CHECKBOX');
  readonly approvalRequireComment = signal(false);
  readonly notificationRecipient = signal<'CLIENT' | 'FUNCIONARIO'>('CLIENT');
  readonly notificationTemplateId = signal('1');
  readonly notificationChannel = signal('EMAIL');
  readonly notificationSubject = signal('');
  readonly notificationMessage = signal('');

  readonly actionTypeOptions: Array<{ label: string; value: ActionType }> = [
    { label: 'Formulario', value: 'FORM' },
    { label: 'Documento', value: 'UPLOAD_DOCUMENT' },
    { label: 'Registro de Datos', value: 'REGISTER_DATA' },
    { label: 'Aprobacion', value: 'APPROVAL' },
    { label: 'Notificacion', value: 'NOTIFICATION' },
  ];

  readonly formFieldTypeOptions: FormFieldType[] = ['TEXT', 'NUMBER', 'DROPDOWN', 'CHECKBOX', 'FILE'];

  readonly registerDataSchema: FormSchemaField[] = [
    { fieldName: 'nombre', description: 'Nombre del solicitante', fieldType: 'TEXT', required: true, options: [] },
    { fieldName: 'apellido', description: 'Apellido del solicitante', fieldType: 'TEXT', required: true, options: [] },
    { fieldName: 'direccion', description: 'Direccion principal', fieldType: 'TEXT', required: true, options: [] },
    { fieldName: 'nacionalidad', description: 'Nacionalidad del solicitante', fieldType: 'TEXT', required: true, options: [] },
    { fieldName: 'documento', description: 'Numero de documento', fieldType: 'TEXT', required: true, options: [] },
  ];

  @Output() readonly propertyUpdated = new EventEmitter<NodePropertyUpdate>();
  private readonly alerts = inject(ConfirmationDialogService);

  readonly validationErrors = computed<string[]>(() => this.validateLocalNode());
  readonly isDirty = computed<boolean>(() => {
    const baseline = this.baselineNodeData();
    const current = this.localNodeData();
    if (!baseline) {
      return false;
    }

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
    });

    return JSON.stringify(stable(baseline)) !== JSON.stringify(stable(current));
  });

  readonly requiresRiskAck = computed<boolean>(() => {
    const baseline = this.baselineNodeData();
    const current = this.localNodeData();
    const selected = this.selectedNode();
    if (!baseline || !selected) {
      return false;
    }

    // ACTION: changing ActionType can invalidate existing task/mobile renderer expectations.
    if (current.type === 'ACTION') {
      const actionTypeChanged = baseline.actionType !== current.actionType;
      const hadSchemaConfigured = Array.isArray(baseline.formSchema) && baseline.formSchema.length > 0;
      if (actionTypeChanged && hadSchemaConfigured) {
        return true;
      }
    }

    // DECISION: changing between CONDITIONAL and LOOP changes runtime semantics.
    if (current.type === 'DECISION') {
      const decisionTypeChanged = baseline.decisionType !== current.decisionType;
      if (decisionTypeChanged) {
        return true;
      }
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
      const conditions = decisionType === 'CONDITIONAL' ? ['SI', 'NO'] : [];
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
      };

      this.localNodeData.set(nextLocal);
      this.baselineNodeData.set(nextLocal);
      this.acknowledgeDestructiveChange.set(false);

      // Pass data as params — do NOT read localNodeData() inside the effect
      // to avoid creating a circular signal dependency that freezes the page.
      this.syncActionModalState(nextLocal.actionType, nextLocal.formSchema);
    });
  }

  showSwimlaneDepartmentField(): boolean {
    return this.localNodeData().type === 'SWIMLANE';
  }

  showActionFields(): boolean {
    return this.localNodeData().type === 'ACTION';
  }

  showDecisionFields(): boolean {
    return this.localNodeData().type === 'DECISION';
  }

  showLegacyPanel(): boolean {
    const type = this.localNodeData().type;
    return type !== 'ACTION' && type !== 'DECISION' && type !== 'SWIMLANE';
  }

  onDepartmentChanged(nextDepartmentId: string): void {
    const selected = this.departments().find((department) => department.id === nextDepartmentId);
    this.localNodeData.update((state) => ({
      ...state,
      departmentId: nextDepartmentId,
      label: selected?.name ?? state.label,
    }));
  }

  onActionTypeChanged(value: ActionType): void {
    const nextType = this.normalizeActionType(value);
    this.localNodeData.update((state) => ({
      ...state,
      actionType: nextType,
      // Resetear el schema al cambiar tipo: el usuario debe reconfigurar el nuevo tipo.
      formSchema: [],
    }));
    this.acknowledgeDestructiveChange.set(false);
    this.currentModalActionType.set(nextType);
    this.syncActionModalState(nextType, []);
    this.actionModalOpen.set(true);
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
    this.localNodeData.update((state) => ({
      ...state,
      loopCount: Number.isFinite(parsed) ? Math.max(1, Math.min(100, Math.trunc(parsed))) : 1,
    }));
  }

  updateLocal(key: 'label', value: string): void {
    this.localNodeData.update((state) => ({ ...state, [key]: value }));
  }

  updateLocalSLA(value: string): void {
    const parsed = Number(value);
    this.localNodeData.update((state) => ({
      ...state,
      sla_hours: Number.isFinite(parsed) ? Math.max(1, Math.trunc(parsed)) : 24,
    }));
  }

  openActionConfigModal(): void {
    if (!this.showActionFields()) {
      return;
    }

    const local = this.localNodeData();
    this.currentModalActionType.set(local.actionType);
    this.syncActionModalState(local.actionType, local.formSchema);
    this.actionModalOpen.set(true);
  }

  closeActionConfigModal(): void {
    this.actionModalOpen.set(false);
  }

  actionTypeLabel(type: ActionType): string {
    return this.actionTypeOptions.find((o) => o.value === type)?.label ?? type;
  }

  addFormBuilderField(): void {
    this.formBuilderFields.update((fields) => [...fields, { fieldName: '', description: '', fieldType: 'TEXT', required: false, optionsText: '' }]);
  }

  removeFormBuilderField(index: number): void {
    this.formBuilderFields.update((fields) => {
      if (fields.length <= 1) {
        return fields;
      }
      return fields.filter((_, fieldIndex) => fieldIndex !== index);
    });
  }

  onFormBuilderChanged(index: number, key: keyof FormBuilderItem, value: string): void {
    this.formBuilderFields.update((fields) => fields.map((field, fieldIndex) => {
      if (fieldIndex !== index) {
        return field;
      }

      const next = { ...field, [key]: value };
      if (key === 'fieldType' && !this.supportsOptions(value as FormFieldType)) {
        next.optionsText = '';
      }

      return next;
    }));
  }

  onFormBuilderRequiredChanged(index: number, checked: boolean): void {
    this.formBuilderFields.update((fields) => fields.map((field, fieldIndex) => {
      if (fieldIndex !== index) {
        return field;
      }
      return { ...field, required: checked };
    }));
  }

  supportsOptions(fieldType: FormFieldType): boolean {
    return fieldType === 'DROPDOWN';
  }

  applyActionConfig(): void {
    // Build schema from current modal signals for the active type.
    const actionType = this.currentModalActionType();
    if (actionType === 'FORM') {
      this.localNodeData.update((state) => ({ ...state, actionType, formSchema: this.buildFormSchemaFromBuilder() }));
    } else if (actionType === 'UPLOAD_DOCUMENT') {
      this.localNodeData.update((state) => ({ ...state, actionType, formSchema: this.buildUploadDocumentSchema() }));
    } else if (actionType === 'REGISTER_DATA') {
      this.localNodeData.update((state) => ({ ...state, actionType, formSchema: [...this.registerDataSchema] }));
    } else if (actionType === 'APPROVAL') {
      this.localNodeData.update((state) => ({ ...state, actionType, formSchema: this.buildApprovalSchema() }));
    } else if (actionType === 'NOTIFICATION') {
      this.localNodeData.update((state) => ({ ...state, actionType, formSchema: this.buildNotificationSchema() }));
    }

    this.actionModalOpen.set(false);
    // Propagate immediately to canvas and WebSocket — no extra click needed.
    void this.applyChanges();
  }

  async applyChanges(): Promise<void> {
    const node = this.selectedNode();
    if (!node) {
      return;
    }

    const localNode = this.localNodeData();
    const errors = this.validationErrors();
    if (errors.length > 0) {
      await this.alerts.warnMissingData('Faltan datos para aplicar', errors);
      return;
    }
    if (this.requiresRiskAck()) {
      const confirmed = await this.alerts.confirmImpactChange(
        'Cambiar el tipo (acción/decisión) puede afectar el avance del flujo.',
      );
      if (!confirmed) {
        return;
      }
    }

    const payload: NodePropertyUpdate = {
      id: localNode.id,
      label: localNode.label.trim(),
      // Solo enviar departmentId al backend — el nombre es solo visual en el frontend.
      departmentId: localNode.type === 'SWIMLANE' ? (localNode.departmentId.trim() || null) : undefined,
      actionType: localNode.type === 'ACTION' ? localNode.actionType : null,
      formSchema: localNode.type === 'ACTION' ? this.normalizeFormSchema(localNode.formSchema) : null,
      decisionType: localNode.type === 'DECISION' ? localNode.decisionType : null,
      loopCount: localNode.type === 'DECISION' && localNode.decisionType === 'LOOP'
        ? this.normalizeLoopCount(localNode.loopCount)
        : null,
      conditions: localNode.type === 'DECISION' && localNode.decisionType === 'CONDITIONAL'
        ? ['SI', 'NO']
        : null,
      sla_hours: localNode.type === 'ACTION' ? localNode.sla_hours : undefined,
    };

    this.propertyUpdated.emit(payload);
    this.baselineNodeData.set(localNode);
    this.acknowledgeDestructiveChange.set(false);
    this.alerts.toastSuccess('Cambios aplicados');
  }

  save(): void {
    void this.applyChanges();
  }

  onLegacySchemaUpdated(event: { nodeId: string; formSchema: FormSchemaField[] }): void {
    this.propertyUpdated.emit({
      id: event.nodeId,
      formSchema: event.formSchema,
    });
  }

  // HTML escaping is handled by AlertsService.

  private validateLocalNode(): string[] {
    const selected = this.selectedNode();
    if (!selected) {
      return [];
    }

    const data = this.localNodeData();
    const errors: string[] = [];

    if (!data.label || !data.label.trim()) {
      errors.push('El nombre (label) es obligatorio.');
    }

    if (data.type === 'ACTION') {
      if (!data.actionType) {
        errors.push('El nodo ACTION debe tener un tipo de acción válido.');
      }

      // FORM must have at least one configured field.
      if (data.actionType === 'FORM') {
        if (!Array.isArray(data.formSchema) || data.formSchema.length === 0) {
          errors.push('FORM requiere al menos 1 campo en el formulario (Configurar acción).');
        }
      }

      if (!data.sla_hours || data.sla_hours < 1) {
        errors.push('El SLA (Horas máximas) debe ser mayor o igual a 1.');
      }

      // NOTIFICATION must declare templateId in schema (even if backend will enforce).
      if (data.actionType === 'NOTIFICATION') {
        const hasTemplateId = Array.isArray(data.formSchema)
          && data.formSchema.some((f) => f?.fieldName === 'templateId');
        if (!hasTemplateId) {
          errors.push('NOTIFICATION requiere templateId (Configurar acción).');
        }
      }
    }

    if (data.type === 'DECISION') {
      if (data.decisionType !== 'CONDITIONAL' && data.decisionType !== 'LOOP') {
        errors.push('El nodo DECISION debe tener un modo de decisión.');
      }

      if (data.decisionType === 'LOOP') {
        const count = this.normalizeLoopCount(data.loopCount);
        if (!Number.isFinite(count) || count < 1) {
          errors.push('En modo CICLO, loopCount debe ser un entero >= 1.');
        }
      }
    }

    return errors;
  }

  trackByDepartment(_: number, department: Department): string {
    return department.id;
  }

  trackByIndex(index: number): number {
    return index;
  }

  trackByFieldName(_: number, field: FormSchemaField): string {
    return field.fieldName;
  }

  /**
   * Populates modal-specific signals from the provided actionType + formSchema.
   * Receives data as PARAMETERS to avoid reading localNodeData() inside a reactive
   * context (effect), which would create a circular signal dependency and freeze the page.
   */
  private syncActionModalState(actionType: ActionType, formSchema: FormSchemaField[]): void {
    // 1. Reset ALL type-specific signals to defaults first.
    this.formBuilderFields.set([{ fieldName: '', description: '', fieldType: 'TEXT', required: false, optionsText: '' }]);
    this.uploadDocDescription.set('Documento requerido para la accion');
    this.uploadDocFileType.set('PDF');
    this.uploadDocMultiple.set(false);
    this.approvalInstruction.set('Se requiere aprobacion manual');
    this.approvalMode.set('CHECKBOX');
    this.approvalRequireComment.set(false);
    this.notificationRecipient.set('CLIENT');
    this.notificationTemplateId.set('1');
    this.notificationChannel.set('EMAIL');
    this.notificationSubject.set('Notificacion del flujo');
    this.notificationMessage.set('Mensaje de notificacion');

    // 2. Populate signals for the active type from saved formSchema (if any).
    if (actionType === 'FORM') {
      this.formBuilderFields.set(this.toBuilderFields(formSchema));
      return;
    }

    if (actionType === 'UPLOAD_DOCUMENT') {
      const descField = formSchema.find((f) => f.fieldName === 'archivo');
      const typeField = formSchema.find((f) => f.fieldName === 'tipoArchivo');
      const multiField = formSchema.find((f) => f.fieldName === 'multiple');
      if (descField) this.uploadDocDescription.set(descField.description);
      if (typeField) this.uploadDocFileType.set(typeField.description);
      if (multiField) this.uploadDocMultiple.set(multiField.description.toLowerCase() === 'true');
      return;
    }

    if (actionType === 'REGISTER_DATA') {
      // Schema is fixed — pre-populate localNodeData so the badge shows "configured".
      // Use a microtask to avoid writing to localNodeData inside a reactive context.
      Promise.resolve().then(() => {
        this.localNodeData.update((state) => ({ ...state, formSchema: [...this.registerDataSchema] }));
      });
      return;
    }

    if (actionType === 'APPROVAL') {
      const instrField = formSchema.find((f) => f.fieldName === 'instruccionAprobacion');
      const modeField  = formSchema.find((f) => f.fieldName === 'decisionAprobacion');
      const commField  = formSchema.find((f) => f.fieldName === 'comentarioRechazo');
      if (instrField) this.approvalInstruction.set(instrField.description);
      if (modeField)  this.approvalMode.set(modeField.fieldType === 'DROPDOWN' ? 'DROPDOWN' : 'CHECKBOX');
      if (commField)  this.approvalRequireComment.set(commField.required === true);
      return;
    }

    if (actionType === 'NOTIFICATION') {
      const tmplField = formSchema.find((f) => f.fieldName === 'templateId');
      const chanField = formSchema.find((f) => f.fieldName === 'canal');
      const subjField = formSchema.find((f) => f.fieldName === 'asunto');
      const msgField  = formSchema.find((f) => f.fieldName === 'mensaje');
      const rcptField = formSchema.find((f) => f.fieldName === 'destinatario');
      if (tmplField) this.notificationTemplateId.set(this.normalizeTemplateIdValue(tmplField.description));
      if (chanField) this.notificationChannel.set(chanField.description);
      if (subjField) this.notificationSubject.set(subjField.description);
      if (msgField)  this.notificationMessage.set(msgField.description);
      if (rcptField) this.notificationRecipient.set(rcptField.description === 'FUNCIONARIO' ? 'FUNCIONARIO' : 'CLIENT');
    }
  }

  private buildFormSchemaFromBuilder(): FormSchemaField[] {
    const sanitized = this.formBuilderFields()
      .map((field) => {
        const fieldName = field.fieldName.trim();
        const description = field.description.trim();
        const fieldType = this.normalizeFormFieldType(field.fieldType);
        const options = this.supportsOptions(fieldType)
          ? field.optionsText.split(',').map((option) => option.trim()).filter((option) => option.length > 0)
          : [];

        if (!fieldName || !description) {
          return null;
        }

        return {
          fieldName,
          description,
          fieldType,
          required: field.required,
          options,
        } as FormSchemaField;
      })
      .filter((field): field is FormSchemaField => !!field);

    if (!sanitized.length) {
      return [
        {
          fieldName: 'campoGeneral',
          description: 'Campo general',
          fieldType: 'TEXT',
          required: false,
          options: [],
        },
      ];
    }

    const uniqueByName = new Map<string, FormSchemaField>();
    for (const field of sanitized) {
      if (!uniqueByName.has(field.fieldName)) {
        uniqueByName.set(field.fieldName, {
          ...field,
          options: this.supportsOptions(field.fieldType) ? field.options : [],
        });
      }
    }

    return [...uniqueByName.values()];
  }

  private buildUploadDocumentSchema(): FormSchemaField[] {
    const description = this.uploadDocDescription().trim() || 'Documento requerido';
    const fileType = this.uploadDocFileType().trim() || 'PDF';
    const multiple = this.uploadDocMultiple();

    return [
      {
        fieldName: 'archivo',
        description,
        fieldType: 'FILE',
        required: true,
        options: [],
      },
      {
        fieldName: 'tipoArchivo',
        description: fileType,
        fieldType: 'TEXT',
        required: false,
        options: [],
      },
      {
        fieldName: 'multiple',
        description: String(multiple),
        fieldType: 'CHECKBOX',
        required: false,
        options: [],
      },
    ];
  }

  private buildApprovalSchema(): FormSchemaField[] {
    const instruction = this.approvalInstruction().trim() || 'Se requiere aprobacion manual';
    const mode = this.approvalMode();
    const requireComment = this.approvalRequireComment();

    const fields: FormSchemaField[] = [
      {
        fieldName: 'instruccionAprobacion',
        description: instruction,
        fieldType: 'TEXT',
        required: true,
        options: [],
      },
    ];

    if (mode === 'DROPDOWN') {
      fields.push({
        fieldName: 'decisionAprobacion',
        description: 'Seleccion de decision final',
        fieldType: 'DROPDOWN',
        required: true,
        options: ['SI', 'NO'],
      });
    } else {
      fields.push({
        fieldName: 'decisionAprobacion',
        description: 'Confirmacion de aprobacion',
        fieldType: 'CHECKBOX',
        required: true,
        options: [],
      });
    }

    if (requireComment) {
      fields.push({
        fieldName: 'comentarioRechazo',
        description: 'Comentario obligatorio para rechazos',
        fieldType: 'TEXT',
        required: true,
        options: [],
      });
    }

    return fields;
  }

  private buildNotificationSchema(): FormSchemaField[] {
    const templateId = this.normalizeTemplateIdValue(this.notificationTemplateId());
    const channel = this.notificationChannel().trim() || 'EMAIL';
    const subject = this.notificationSubject().trim() || 'Notificacion del flujo';
    const message = this.notificationMessage().trim() || 'Mensaje de notificacion';
    const recipient = this.notificationRecipient();

    return [
      {
        fieldName: 'templateId',
        description: templateId,
        fieldType: 'NUMBER',
        required: true,
        options: [],
      },
      {
        fieldName: 'destinatario',
        description: recipient,
        fieldType: 'TEXT',
        required: true,
        options: [],
      },
      {
        fieldName: 'canal',
        description: channel,
        fieldType: 'TEXT',
        required: true,
        options: [],
      },
      {
        fieldName: 'asunto',
        description: subject,
        fieldType: 'TEXT',
        required: true,
        options: [],
      },
      {
        fieldName: 'mensaje',
        description: message,
        fieldType: 'TEXT',
        required: true,
        options: [],
      },
    ];
  }

  private toBuilderFields(formSchema: FormSchemaField[]): FormBuilderItem[] {
    if (!formSchema.length) {
      return [{ fieldName: '', description: '', fieldType: 'TEXT', required: false, optionsText: '' }];
    }

    return formSchema.map((field) => ({
      fieldName: field.fieldName,
      description: field.description,
      fieldType: this.normalizeFormFieldType(field.fieldType),
      required: field.required ?? false,
      optionsText: this.supportsOptions(this.normalizeFormFieldType(field.fieldType)) ? field.options.join(', ') : '',
    }));
  }

  private emptyLocalNode(): LocalNodeData {
    return {
      id: '',
      label: '',
      type: '',
      departmentId: '',
      actionType: 'FORM',
      decisionType: 'CONDITIONAL',
      loopCount: null,
      conditions: ['SI', 'NO'],
      formSchema: [],
      sla_hours: 24,
    };
  }

  private normalizeActionType(value: string | null | undefined): ActionType {
    const normalized = (value ?? '').trim().toUpperCase().replace(/[\s-]+/g, '_');
    if (normalized === 'FORM' || normalized === 'FORMULARIO') {
      return 'FORM';
    }
    if (normalized === 'UPLOAD_DOCUMENT' || normalized === 'UPLOADDOC' || normalized === 'DOCUMENT' || normalized === 'DOCUMENTO') {
      return 'UPLOAD_DOCUMENT';
    }
    if (normalized === 'REGISTER_DATA' || normalized === 'REGISTER' || normalized === 'REGISTRO_DATOS') {
      return 'REGISTER_DATA';
    }
    if (normalized === 'APPROVAL' || normalized === 'APROBACION') {
      return 'APPROVAL';
    }
    if (normalized === 'NOTIFICATION' || normalized === 'NOTIFICACION') {
      return 'NOTIFICATION';
    }

    return 'FORM';
  }

  private normalizeFormFieldType(value: string | null | undefined): FormFieldType {
    const normalized = (value ?? '').trim().toUpperCase();
    if (normalized === 'TEXT' || normalized === 'NUMBER' || normalized === 'DROPDOWN' || normalized === 'CHECKBOX' || normalized === 'FILE') {
      return normalized;
    }

    return 'TEXT';
  }

  private normalizeLoopCount(value: unknown): number {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      return 1;
    }

    return Math.max(1, Math.min(100, Math.trunc(value)));
  }

  private normalizeTemplateIdValue(value: unknown): string {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return String(Math.max(1, Math.trunc(value)));
    }

    if (typeof value === 'string') {
      const parsed = Number(value.trim());
      if (Number.isFinite(parsed)) {
        return String(Math.max(1, Math.trunc(parsed)));
      }
    }

    return '1';
  }

  private normalizeFormSchema(value: unknown): FormSchemaField[] {
    if (!Array.isArray(value)) {
      return [];
    }

    return value
      .map((entry) => {
        if (!entry || typeof entry !== 'object') {
          return null;
        }

        const candidate = entry as Record<string, unknown>;
        const fieldName = typeof candidate['fieldName'] === 'string' ? candidate['fieldName'].trim() : '';
        const description = typeof candidate['description'] === 'string' ? candidate['description'].trim() : '';
        const fieldType = this.normalizeFormFieldType(typeof candidate['fieldType'] === 'string' ? candidate['fieldType'] : null);
        const required = candidate['required'] === true;
        const options = Array.isArray(candidate['options'])
          ? candidate['options'].filter((option): option is string => typeof option === 'string').map((option) => option.trim()).filter((option) => option.length > 0)
          : [];

        if (!fieldName || !description) {
          return null;
        }

        return {
          fieldName,
          description,
          fieldType,
          required,
          options: this.supportsOptions(fieldType) ? options : [],
        } as FormSchemaField;
      })
      .filter((entry): entry is FormSchemaField => !!entry);
  }
}
