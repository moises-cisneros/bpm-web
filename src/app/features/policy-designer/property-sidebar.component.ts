import { ChangeDetectionStrategy, Component, EventEmitter, Output, effect, input, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import type { Department } from '../../shared/models/department.models';
import type { DecisionType, FormFieldType, FormSchemaField, NodePropertyUpdate, SelectedNodeInfo } from '../../shared/models/designer.models';

type ActionType = 'FORM' | 'UPLOAD_DOCUMENT' | 'REGISTER_DATA' | 'APPROVAL' | 'NOTIFICATION' | 'OTHER';

interface LocalNodeData {
  id: string;
  label: string;
  type: string;
  departmentId: string;
  departmentName: string;
  actionType: ActionType;
  actionName: string;
  decisionType: DecisionType;
  loopCount: number | null;
  conditions: string[];
  formSchema: FormSchemaField[];
}

interface FormBuilderItem {
  fieldName: string;
  description: string;
  fieldType: FormFieldType;
  optionsText: string;
}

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
            <span>Nombre</span>
            <input [value]="localNodeData().label" (input)="updateLocal('label', $any($event.target).value)" />
          </label>

          <label class="field" *ngIf="showSwimlaneDepartmentField()">
            <span>Departamento</span>
            <select [value]="localNodeData().departmentId" (change)="onDepartmentChanged($any($event.target).value)">
              <option value="">Sin departamento</option>
              <option *ngFor="let department of departments(); trackBy: trackByDepartment" [value]="department.id">
                {{ department.name }}
              </option>
            </select>
          </label>

          <label class="field" *ngIf="showActionFields()">
            <span>Tipo de accion</span>
            <select [value]="localNodeData().actionType" (change)="onActionTypeChanged($any($event.target).value)">
              <option *ngFor="let option of actionTypeOptions" [value]="option.value">{{ option.label }}</option>
            </select>
          </label>

          <label class="field" *ngIf="showActionFields()">
            <span>Nombre de accion</span>
            <input [value]="localNodeData().actionName" (input)="updateLocal('actionName', $any($event.target).value)" placeholder="Ej. Carga de DNI" />
          </label>

          <button type="button" class="ghost" *ngIf="showActionFields()" (click)="openActionConfigModal()">Configurar accion</button>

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
                step="1"
                [value]="localNodeData().loopCount ?? 1"
                (input)="onLoopCountInput($any($event.target).value)"
              />
            </label>

            <p class="hint" *ngIf="localNodeData().decisionType === 'CONDITIONAL'">
              El flujo condicional fuerza exactamente 2 salidas etiquetadas SI y NO.
            </p>
          </div>

          <button type="button" class="btn-primary" (click)="applyChanges()">Aplicar cambios</button>
        </div>

        <ng-template #emptyState>
          <p class="empty">Elige un nodo en el lienzo para editar su configuracion.</p>
        </ng-template>
      </section>
    </aside>

    <div class="modal-backdrop" *ngIf="actionModalOpen()" (click)="closeActionConfigModal()"></div>

    <section class="action-modal" *ngIf="actionModalOpen()" role="dialog" aria-modal="true">
      <h3>Configurador de accion</h3>
      <p class="caption">Tipo actual: {{ localNodeData().actionType }}</p>

      <div class="modal-content" *ngIf="localNodeData().actionType === 'FORM'">
        <div class="conditions-head">
          <span>Campos del formulario</span>
          <button type="button" class="ghost" (click)="addFormBuilderField()">Agregar campo</button>
        </div>

        <div class="condition-row builder" *ngFor="let field of formBuilderFields(); let i = index; trackBy: trackByIndex">
          <input [value]="field.fieldName" (input)="onFormBuilderChanged(i, 'fieldName', $any($event.target).value)" placeholder="Nombre del campo" />
          <input [value]="field.description" (input)="onFormBuilderChanged(i, 'description', $any($event.target).value)" placeholder="Descripcion" />
          <select [value]="field.fieldType" (change)="onFormBuilderChanged(i, 'fieldType', $any($event.target).value)">
            <option *ngFor="let option of formFieldTypeOptions" [value]="option">{{ option }}</option>
          </select>
          <input
            [value]="field.optionsText"
            (input)="onFormBuilderChanged(i, 'optionsText', $any($event.target).value)"
            [disabled]="!supportsOptions(field.fieldType)"
            placeholder="Opciones (coma separadas)"
          />
          <button type="button" class="danger" (click)="removeFormBuilderField(i)" [disabled]="formBuilderFields().length <= 1">Quitar</button>
        </div>
      </div>

      <div class="modal-content" *ngIf="localNodeData().actionType === 'UPLOAD_DOCUMENT'">
        <label class="field">
          <span>Descripcion</span>
          <input [value]="uploadDocDescription()" (input)="uploadDocDescription.set($any($event.target).value)" />
        </label>

        <label class="field">
          <span>Tipo de archivo</span>
          <input [value]="uploadDocFileType()" (input)="uploadDocFileType.set($any($event.target).value)" placeholder="PDF, JPG, PNG..." />
        </label>

        <label class="checkbox-row">
          <input type="checkbox" [checked]="uploadDocMultiple()" (change)="uploadDocMultiple.set($any($event.target).checked)" />
          <span>Permitir multiples archivos</span>
        </label>
      </div>

      <div class="modal-content" *ngIf="localNodeData().actionType === 'REGISTER_DATA'">
        <p class="hint">Este esquema es inmutable por contrato para REGISTER_DATA.</p>
        <ul class="schema-preview">
          <li *ngFor="let field of registerDataSchema; trackBy: trackByFieldName">
            {{ field.fieldName }} ({{ field.fieldType }})
          </li>
        </ul>
      </div>

      <div class="modal-content" *ngIf="localNodeData().actionType === 'APPROVAL'">
        <label class="field">
          <span>Instruccion</span>
          <input [value]="approvalInstruction()" (input)="approvalInstruction.set($any($event.target).value)" placeholder="Ej. Aprobado por supervisor" />
        </label>

        <label class="field">
          <span>Modo de aprobacion</span>
          <select [value]="approvalMode()" (change)="approvalMode.set($any($event.target).value)">
            <option value="CHECKBOX">Checkbox</option>
            <option value="DROPDOWN">Dropdown SI/NO</option>
          </select>
        </label>
      </div>

      <div class="modal-content" *ngIf="localNodeData().actionType === 'NOTIFICATION'">
        <label class="field">
          <span>Canal</span>
          <input [value]="notificationChannel()" (input)="notificationChannel.set($any($event.target).value)" placeholder="EMAIL, SMS, PUSH" />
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

      <div class="modal-content" *ngIf="localNodeData().actionType === 'OTHER'">
        <label class="field">
          <span>Campo base</span>
          <input [value]="otherFieldLabel()" (input)="otherFieldLabel.set($any($event.target).value)" />
        </label>

        <label class="field">
          <span>Tipo de dato</span>
          <select [value]="otherFieldType()" (change)="otherFieldType.set($any($event.target).value)">
            <option *ngFor="let option of formFieldTypeOptions" [value]="option">{{ option }}</option>
          </select>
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
      .field { display: flex; flex-direction: column; gap: 6px; }
      .field span, .section-title { color: var(--on-surface-variant); text-transform: uppercase; letter-spacing: 0.05em; font-size: 0.72rem; font-family: Inter, sans-serif; }
      input, select { border: none; border-radius: 10px; background: var(--surface-container-high); color: var(--on-surface); padding: 10px 12px; font-family: Manrope, sans-serif; }
      input:focus-visible, select:focus-visible { outline: none; box-shadow: 0 0 0 2px color-mix(in srgb, var(--primary-fixed) 55%, transparent); }
      .btn-primary { margin-top: 6px; background: linear-gradient(135deg, var(--primary), var(--primary-container)); color: var(--surface-container-lowest); border: none; border-radius: 8px; padding: 10px 14px; font-family: Inter, sans-serif; }
      .ghost { border: none; border-radius: 8px; padding: 8px 10px; font-family: Inter, sans-serif; color: var(--primary); background: var(--surface-container-high); }
      .danger { border: none; border-radius: 8px; padding: 8px 10px; font-family: Inter, sans-serif; color: #ffffff; background: #b63f3f; }
      .empty { color: var(--on-surface-variant); font-family: Inter, sans-serif; }

      .decision { display: flex; flex-direction: column; gap: 8px; }
      .radio-row, .checkbox-row { display: flex; align-items: center; gap: 8px; color: var(--on-surface); }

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
      .condition-row.builder { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)) auto; gap: 8px; }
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
  readonly localNodeData = signal<LocalNodeData>(this.emptyLocalNode());

  readonly formBuilderFields = signal<FormBuilderItem[]>([{ fieldName: '', description: '', fieldType: 'TEXT', optionsText: '' }]);
  readonly uploadDocDescription = signal('');
  readonly uploadDocFileType = signal('');
  readonly uploadDocMultiple = signal(false);
  readonly approvalInstruction = signal('');
  readonly approvalMode = signal<'CHECKBOX' | 'DROPDOWN'>('CHECKBOX');
  readonly notificationChannel = signal('EMAIL');
  readonly notificationSubject = signal('');
  readonly notificationMessage = signal('');
  readonly otherFieldLabel = signal('datoLibre');
  readonly otherFieldType = signal<FormFieldType>('TEXT');

  readonly actionTypeOptions: Array<{ label: string; value: ActionType }> = [
    { label: 'Formulario', value: 'FORM' },
    { label: 'Documento', value: 'UPLOAD_DOCUMENT' },
    { label: 'Registro de Datos', value: 'REGISTER_DATA' },
    { label: 'Aprobacion', value: 'APPROVAL' },
    { label: 'Notificacion', value: 'NOTIFICATION' },
    { label: 'Otro', value: 'OTHER' },
  ];

  readonly formFieldTypeOptions: FormFieldType[] = ['TEXT', 'NUMBER', 'DROPDOWN', 'CHECKBOX', 'FILE'];

  readonly registerDataSchema: FormSchemaField[] = [
    { fieldName: 'nombre', description: 'Nombre del solicitante', fieldType: 'TEXT', options: [] },
    { fieldName: 'apellido', description: 'Apellido del solicitante', fieldType: 'TEXT', options: [] },
    { fieldName: 'direccion', description: 'Direccion principal', fieldType: 'TEXT', options: [] },
    { fieldName: 'nacionalidad', description: 'Nacionalidad del solicitante', fieldType: 'TEXT', options: [] },
    { fieldName: 'documento', description: 'Numero de documento', fieldType: 'TEXT', options: [] },
  ];

  @Output() readonly propertyUpdated = new EventEmitter<NodePropertyUpdate>();

  constructor() {
    effect(() => {
      const node = this.selectedNode();
      if (!node) {
        this.localNodeData.set(this.emptyLocalNode());
        return;
      }

      const decisionType = node.decisionType === 'LOOP' ? 'LOOP' : 'CONDITIONAL';
      const conditions = decisionType === 'CONDITIONAL' ? ['SI', 'NO'] : [];
      this.localNodeData.set({
        id: node.id,
        type: node.type,
        label: node.label ?? '',
        departmentId: node.departmentId ?? '',
        departmentName: node.departmentName ?? '',
        actionType: this.normalizeActionType(node.actionType),
        actionName: node.actionName ?? '',
        decisionType,
        loopCount: decisionType === 'LOOP' ? this.normalizeLoopCount(node.loopCount) : null,
        conditions,
        formSchema: this.normalizeFormSchema(node.formSchema),
      });

      this.syncActionModalState();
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

  onDepartmentChanged(nextDepartmentId: string): void {
    const selected = this.departments().find((department) => department.id === nextDepartmentId);
    this.localNodeData.update((state) => ({
      ...state,
      departmentId: nextDepartmentId,
      departmentName: selected?.name ?? '',
    }));
  }

  onActionTypeChanged(value: ActionType): void {
    const nextType = this.normalizeActionType(value);
    this.localNodeData.update((state) => ({ ...state, actionType: nextType }));
    this.syncActionModalState();
  }

  onDecisionTypeChanged(nextDecisionType: DecisionType): void {
    this.localNodeData.update((state) => ({
      ...state,
      decisionType: nextDecisionType,
      loopCount: nextDecisionType === 'LOOP' ? (state.loopCount ?? 1) : null,
      conditions: nextDecisionType === 'CONDITIONAL' ? ['SI', 'NO'] : [],
    }));
  }

  onLoopCountInput(rawValue: string): void {
    const parsed = Number(rawValue);
    this.localNodeData.update((state) => ({
      ...state,
      loopCount: Number.isFinite(parsed) ? Math.max(1, Math.trunc(parsed)) : 1,
    }));
  }

  updateLocal(key: 'label' | 'actionName', value: string): void {
    this.localNodeData.update((state) => ({ ...state, [key]: value }));
  }

  openActionConfigModal(): void {
    if (!this.showActionFields()) {
      return;
    }

    this.syncActionModalState();
    this.actionModalOpen.set(true);
  }

  closeActionConfigModal(): void {
    this.actionModalOpen.set(false);
  }

  addFormBuilderField(): void {
    this.formBuilderFields.update((fields) => [...fields, { fieldName: '', description: '', fieldType: 'TEXT', optionsText: '' }]);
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

  supportsOptions(fieldType: FormFieldType): boolean {
    return fieldType === 'DROPDOWN';
  }

  applyActionConfig(): void {
    const actionType = this.localNodeData().actionType;
    if (actionType === 'FORM') {
      this.localNodeData.update((state) => ({
        ...state,
        formSchema: this.buildFormSchemaFromBuilder(),
      }));
    } else if (actionType === 'UPLOAD_DOCUMENT') {
      this.localNodeData.update((state) => ({
        ...state,
        formSchema: this.buildUploadDocumentSchema(),
      }));
    } else if (actionType === 'REGISTER_DATA') {
      this.localNodeData.update((state) => ({
        ...state,
        formSchema: [...this.registerDataSchema],
      }));
    } else if (actionType === 'APPROVAL') {
      this.localNodeData.update((state) => ({
        ...state,
        formSchema: this.buildApprovalSchema(),
      }));
    } else if (actionType === 'NOTIFICATION') {
      this.localNodeData.update((state) => ({
        ...state,
        formSchema: this.buildNotificationSchema(),
      }));
    } else if (actionType === 'OTHER') {
      this.localNodeData.update((state) => ({
        ...state,
        formSchema: this.buildOtherSchema(),
      }));
    }

    this.actionModalOpen.set(false);
  }

  applyChanges(): void {
    const node = this.selectedNode();
    if (!node) {
      return;
    }

    const localNode = this.localNodeData();

    const payload: NodePropertyUpdate = {
      id: localNode.id,
      label: localNode.label.trim(),
      departmentName: localNode.type === 'SWIMLANE' ? (localNode.departmentName.trim() || null) : undefined,
      departmentId: localNode.type === 'SWIMLANE' ? (localNode.departmentId.trim() || null) : undefined,
      actionType: localNode.type === 'ACTION' ? localNode.actionType : null,
      actionName: localNode.type === 'ACTION' ? (localNode.actionName.trim() || null) : null,
      formSchema: localNode.type === 'ACTION' ? this.normalizeFormSchema(localNode.formSchema) : null,
      decisionType: localNode.type === 'DECISION' ? localNode.decisionType : null,
      loopCount: localNode.type === 'DECISION' && localNode.decisionType === 'LOOP'
        ? this.normalizeLoopCount(localNode.loopCount)
        : null,
      conditions: localNode.type === 'DECISION' && localNode.decisionType === 'CONDITIONAL'
        ? ['SI', 'NO']
        : null,
    };

    this.propertyUpdated.emit(payload);
  }

  save(): void {
    this.applyChanges();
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

  private syncActionModalState(): void {
    const localNode = this.localNodeData();
    if (localNode.actionType === 'FORM') {
      this.formBuilderFields.set(this.toBuilderFields(localNode.formSchema));
      return;
    }

    if (localNode.actionType === 'UPLOAD_DOCUMENT') {
      const descriptionField = localNode.formSchema.find((field) => field.fieldName === 'descripcion');
      const fileTypeField = localNode.formSchema.find((field) => field.fieldName === 'tipoArchivo');
      const multipleField = localNode.formSchema.find((field) => field.fieldName === 'multiple');
      this.uploadDocDescription.set(descriptionField?.description ?? 'Documento requerido para la accion');
      this.uploadDocFileType.set(fileTypeField?.description ?? 'PDF');
      this.uploadDocMultiple.set((multipleField?.description ?? '').toLowerCase() === 'true');
      return;
    }

    if (localNode.actionType === 'REGISTER_DATA') {
      this.localNodeData.update((state) => ({ ...state, formSchema: [...this.registerDataSchema] }));
      return;
    }

    if (localNode.actionType === 'APPROVAL') {
      const instructionField = localNode.formSchema.find((field) => field.fieldName === 'instruccionAprobacion');
      const decisionField = localNode.formSchema.find((field) => field.fieldName === 'decisionAprobacion');
      this.approvalInstruction.set(instructionField?.description ?? 'Se requiere aprobacion manual');
      this.approvalMode.set(decisionField?.fieldType === 'DROPDOWN' ? 'DROPDOWN' : 'CHECKBOX');
      return;
    }

    if (localNode.actionType === 'NOTIFICATION') {
      const channelField = localNode.formSchema.find((field) => field.fieldName === 'canal');
      const subjectField = localNode.formSchema.find((field) => field.fieldName === 'asunto');
      const messageField = localNode.formSchema.find((field) => field.fieldName === 'mensaje');
      this.notificationChannel.set(channelField?.description ?? 'EMAIL');
      this.notificationSubject.set(subjectField?.description ?? 'Notificacion del flujo');
      this.notificationMessage.set(messageField?.description ?? 'Mensaje de notificacion');
      return;
    }

    if (localNode.actionType === 'OTHER') {
      const firstField = localNode.formSchema[0];
      this.otherFieldLabel.set(firstField?.fieldName ?? 'datoLibre');
      this.otherFieldType.set(firstField?.fieldType ?? 'TEXT');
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
        options: [],
      },
      {
        fieldName: 'tipoArchivo',
        description: fileType,
        fieldType: 'TEXT',
        options: [],
      },
      {
        fieldName: 'multiple',
        description: String(multiple),
        fieldType: 'CHECKBOX',
        options: [],
      },
    ];
  }

  private buildApprovalSchema(): FormSchemaField[] {
    const instruction = this.approvalInstruction().trim() || 'Se requiere aprobacion manual';
    const mode = this.approvalMode();

    if (mode === 'DROPDOWN') {
      return [
        {
          fieldName: 'instruccionAprobacion',
          description: instruction,
          fieldType: 'TEXT',
          options: [],
        },
        {
          fieldName: 'decisionAprobacion',
          description: 'Seleccion de decision final',
          fieldType: 'DROPDOWN',
          options: ['SI', 'NO'],
        },
      ];
    }

    return [
      {
        fieldName: 'instruccionAprobacion',
        description: instruction,
        fieldType: 'TEXT',
        options: [],
      },
      {
        fieldName: 'decisionAprobacion',
        description: 'Confirmacion de aprobacion',
        fieldType: 'CHECKBOX',
        options: [],
      },
    ];
  }

  private buildNotificationSchema(): FormSchemaField[] {
    const channel = this.notificationChannel().trim() || 'EMAIL';
    const subject = this.notificationSubject().trim() || 'Notificacion del flujo';
    const message = this.notificationMessage().trim() || 'Mensaje de notificacion';

    return [
      {
        fieldName: 'canal',
        description: channel,
        fieldType: 'TEXT',
        options: [],
      },
      {
        fieldName: 'asunto',
        description: subject,
        fieldType: 'TEXT',
        options: [],
      },
      {
        fieldName: 'mensaje',
        description: message,
        fieldType: 'TEXT',
        options: [],
      },
    ];
  }

  private buildOtherSchema(): FormSchemaField[] {
    const fieldName = this.otherFieldLabel().trim() || 'datoLibre';
    const fieldType = this.normalizeFormFieldType(this.otherFieldType());
    return [
      {
        fieldName,
        description: 'Campo configurable para accion OTHER',
        fieldType,
        options: fieldType === 'DROPDOWN' ? ['Opcion 1'] : [],
      },
    ];
  }

  private toBuilderFields(formSchema: FormSchemaField[]): FormBuilderItem[] {
    if (!formSchema.length) {
      return [{ fieldName: '', description: '', fieldType: 'TEXT', optionsText: '' }];
    }

    return formSchema.map((field) => ({
      fieldName: field.fieldName,
      description: field.description,
      fieldType: this.normalizeFormFieldType(field.fieldType),
      optionsText: this.supportsOptions(this.normalizeFormFieldType(field.fieldType)) ? field.options.join(', ') : '',
    }));
  }

  private emptyLocalNode(): LocalNodeData {
    return {
      id: '',
      label: '',
      type: '',
      departmentId: '',
      departmentName: '',
      actionType: 'OTHER',
      actionName: '',
      decisionType: 'CONDITIONAL',
      loopCount: null,
      conditions: ['SI', 'NO'],
      formSchema: [],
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
    if (normalized === 'OTHER' || normalized === 'OTRO') {
      return 'OTHER';
    }

    return 'OTHER';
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

    return Math.max(1, Math.trunc(value));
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
          options: this.supportsOptions(fieldType) ? options : [],
        } as FormSchemaField;
      })
      .filter((entry): entry is FormSchemaField => !!entry);
  }
}
