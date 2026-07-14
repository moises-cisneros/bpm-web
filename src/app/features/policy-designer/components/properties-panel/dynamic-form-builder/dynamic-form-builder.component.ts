import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import type { FormFieldType, FormSchemaField } from '../../../models/designer.model';

@Component({
  selector: 'app-dynamic-form-builder',
  standalone: true,
  imports: [CommonModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dynamic-form-builder.component.html',
  styleUrl: './dynamic-form-builder.component.scss'
})
export class DynamicFormBuilderComponent {
  @Input() set schema(value: FormSchemaField[]) {
    const current = JSON.stringify(this.buildFormSchema());
    const incoming = JSON.stringify(value ?? []);
    if (current !== incoming) {
      this.fields.set(this.toBuilderFields(value));
    }
  }
  @Output() readonly schemaChange = new EventEmitter<FormSchemaField[]>();

  readonly fields = signal<{ fieldName: string; description: string; fieldType: FormFieldType; required: boolean; optionsText: string }[]>([]);
  readonly formFieldTypeOptions: FormFieldType[] = ['TEXT', 'NUMBER', 'DROPDOWN', 'CHECKBOX', 'FILE', 'DATAGRID', 'TAGS', 'TEXTAREA', 'BUTTON'];

  private dragFromIndex: number | null = null;

  addField(): void {
    const list = this.fields();
    this.fields.set([...list, { fieldName: `campo_${Date.now()}`, description: 'Nuevo campo', fieldType: 'TEXT', required: false, optionsText: '' }]);
    this.emitChange();
  }

  removeField(index: number): void {
    this.fields.update((f) => f.length <= 1 ? f : f.filter((_, i) => i !== index));
    this.emitChange();
  }

  onDescriptionChange(index: number, newDesc: string): void {
    this.fields.update((f) => {
      const copy = [...f];
      copy[index].description = newDesc;
      if (!copy[index].fieldName || copy[index].fieldName.startsWith('campo_')) {
        copy[index].fieldName = this.slugify(newDesc) || `campo_${Date.now()}`;
      }
      return copy;
    });
    this.emitChange();
  }

  private slugify(text: string): string {
    return text.toString().toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\\s+/g, '_')
      .replace(/[^\\w\\-]+/g, '')
      .replace(/\\-\\-+/g, '_')
      .replace(/^-+/, '')
      .replace(/-+$/, '');
  }

  supportsOptions(fieldType: FormFieldType): boolean {
    return fieldType === 'DROPDOWN' || fieldType === 'TAGS';
  }

  onDragStart(index: number): void {
    this.dragFromIndex = index;
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
  }

  onDrop(targetIndex: number, event: DragEvent): void {
    event.preventDefault();
    if (this.dragFromIndex === null || this.dragFromIndex === targetIndex) return;

    this.fields.update((list) => {
      const copy = [...list];
      const [moved] = copy.splice(this.dragFromIndex!, 1);
      copy.splice(targetIndex, 0, moved);
      return copy;
    });
    this.dragFromIndex = null;
    this.emitChange();
  }

  trackByIndex(index: number, item: any): number {
    return index;
  }

  emitChange(): void {
    this.schemaChange.emit(this.buildFormSchema());
  }

  private toBuilderFields(formSchema: FormSchemaField[]): any[] {
    if (!formSchema || !formSchema.length) {
      return [{ fieldName: `campo_${Date.now()}`, description: '', fieldType: 'TEXT', required: false, optionsText: '' }];
    }
    return formSchema.map((field) => ({
      fieldName: field.fieldName || `campo_${Date.now()}`,
      description: field.description || '',
      fieldType: field.fieldType || 'TEXT',
      required: field.required ?? false,
      optionsText: this.supportsOptions(field.fieldType) && Array.isArray(field.options) ? field.options.join(', ') : '',
    }));
  }

  private buildFormSchema(): FormSchemaField[] {
    const sanitized = this.fields()
      .map((field) => {
        const fieldName = field.fieldName.trim() || `campo_${Date.now()}`;
        const description = field.description.trim() || 'Nuevo campo';
        const options = this.supportsOptions(field.fieldType)
          ? field.optionsText.split(',').map((o) => o.trim()).filter((o) => o.length > 0)
          : [];
        return { fieldName, description, fieldType: field.fieldType, required: field.required, options } as FormSchemaField;
      });

    const uniqueByName = new Map<string, FormSchemaField>();
    for (const field of sanitized) {
      if (!uniqueByName.has(field.fieldName)) uniqueByName.set(field.fieldName, field);
    }
    return [...uniqueByName.values()];
  }
}
