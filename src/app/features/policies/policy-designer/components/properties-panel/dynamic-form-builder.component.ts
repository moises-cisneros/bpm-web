import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import type { FormFieldType, FormSchemaField } from '../../../../../features/policies/policy-designer/models/designer.model';

interface FormBuilderItem {
  fieldName: string;
  description: string;
  fieldType: FormFieldType;
  required: boolean;
  optionsText: string;
}

@Component({
  selector: 'app-dynamic-form-builder',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="form-builder">
      <div class="conditions-head">
        <span>Campos del formulario</span>
        <button type="button" class="ghost" (click)="addField()">Agregar campo</button>
      </div>

      <div class="condition-row builder" *ngFor="let field of fields(); let i = index; trackBy: trackByIndex">
        <input [value]="field.fieldName" (input)="onFieldChanged(i, 'fieldName', $any($event.target).value)" placeholder="ID Campo" />
        <input [value]="field.description" (input)="onFieldChanged(i, 'description', $any($event.target).value)" placeholder="Descripción" />
        <select (change)="onFieldChanged(i, 'fieldType', $any($event.target).value)">
          <option *ngFor="let option of formFieldTypeOptions" [value]="option" [selected]="field.fieldType === option">{{ option }}</option>
        </select>
        <label class="checkbox-row compact">
          <input type="checkbox" [checked]="field.required" (change)="onRequiredChanged(i, $any($event.target).checked)" />
          <span>Req.</span>
        </label>
        <input
          [value]="field.optionsText"
          (input)="onFieldChanged(i, 'optionsText', $any($event.target).value)"
          [disabled]="!supportsOptions(field.fieldType)"
          placeholder="Opciones (coma separadas)"
        />
        <button type="button" class="danger" (click)="removeField(i)" [disabled]="fields().length <= 1">X</button>
      </div>
    </div>
  `,
  styles: [`
    .form-builder { display: flex; flex-direction: column; gap: 10px; margin-top: 10px; background: var(--surface-container-low); padding: 10px; border-radius: 8px;}
    .conditions-head { display: flex; align-items: center; justify-content: space-between; }
    .conditions-head span { color: var(--on-surface-variant); text-transform: uppercase; letter-spacing: 0.05em; font-size: 0.72rem; font-family: Inter, sans-serif; }
    .ghost { border: none; border-radius: 6px; padding: 4px 8px; font-family: Inter, sans-serif; color: var(--primary); background: var(--surface-container-high); cursor: pointer; font-size: 0.75rem;}
    .danger { border: none; border-radius: 6px; padding: 4px 8px; font-family: Inter, sans-serif; color: #ffffff; background: #b63f3f; cursor: pointer; }
    .danger:disabled { opacity: 0.5; cursor: not-allowed; }
    .condition-row.builder { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)) auto minmax(0, 1fr) auto; gap: 8px; align-items: center; }
    input, select { border: none; border-radius: 6px; background: var(--surface-container-high); color: var(--on-surface); padding: 6px 8px; font-family: Manrope, sans-serif; font-size: 0.75rem; }
    input:focus-visible, select:focus-visible { outline: none; box-shadow: 0 0 0 2px color-mix(in srgb, var(--primary-fixed) 55%, transparent); }
    input:disabled { opacity: 0.5; }
    .checkbox-row { display: flex; align-items: center; gap: 4px; color: var(--on-surface); font-size: 0.75rem; }
  `]
})
export class DynamicFormBuilderComponent {
  @Input() set schema(value: FormSchemaField[]) {
    this.fields.set(this.toBuilderFields(value));
  }
  @Output() readonly schemaChange = new EventEmitter<FormSchemaField[]>();

  readonly fields = signal<FormBuilderItem[]>([{ fieldName: '', description: '', fieldType: 'TEXT', required: false, optionsText: '' }]);
  readonly formFieldTypeOptions: FormFieldType[] = ['TEXT', 'NUMBER', 'DROPDOWN', 'CHECKBOX', 'FILE'];

  addField(): void {
    this.fields.update((f) => [...f, { fieldName: '', description: '', fieldType: 'TEXT', required: false, optionsText: '' }]);
    this.emitChange();
  }

  removeField(index: number): void {
    this.fields.update((f) => f.length <= 1 ? f : f.filter((_, i) => i !== index));
    this.emitChange();
  }

  onFieldChanged(index: number, key: keyof FormBuilderItem, value: string): void {
    this.fields.update((f) => f.map((field, i) => {
      if (i !== index) return field;
      const next = { ...field, [key]: value };
      if (key === 'fieldType' && !this.supportsOptions(value as FormFieldType)) {
        next.optionsText = '';
      }
      return next;
    }));
    this.emitChange();
  }

  onRequiredChanged(index: number, checked: boolean): void {
    this.fields.update((f) => f.map((field, i) => i === index ? { ...field, required: checked } : field));
    this.emitChange();
  }

  supportsOptions(fieldType: FormFieldType): boolean {
    return fieldType === 'DROPDOWN';
  }

  trackByIndex(index: number): number {
    return index;
  }

  private emitChange(): void {
    this.schemaChange.emit(this.buildFormSchema());
  }

  private toBuilderFields(formSchema: FormSchemaField[]): FormBuilderItem[] {
    if (!formSchema || !formSchema.length) {
      return [{ fieldName: '', description: '', fieldType: 'TEXT', required: false, optionsText: '' }];
    }
    return formSchema.map((field) => ({
      fieldName: field.fieldName,
      description: field.description,
      fieldType: field.fieldType,
      required: field.required ?? false,
      optionsText: this.supportsOptions(field.fieldType) ? field.options.join(', ') : '',
    }));
  }

  private buildFormSchema(): FormSchemaField[] {
    const sanitized = this.fields()
      .map((field) => {
        const fieldName = field.fieldName.trim();
        const description = field.description.trim();
        const options = this.supportsOptions(field.fieldType)
          ? field.optionsText.split(',').map((o) => o.trim()).filter((o) => o.length > 0)
          : [];
        if (!fieldName || !description) return null;
        return { fieldName, description, fieldType: field.fieldType, required: field.required, options } as FormSchemaField;
      })
      .filter((field): field is FormSchemaField => !!field);

    const uniqueByName = new Map<string, FormSchemaField>();
    for (const field of sanitized) {
      if (!uniqueByName.has(field.fieldName)) uniqueByName.set(field.fieldName, field);
    }
    return [...uniqueByName.values()];
  }
}
