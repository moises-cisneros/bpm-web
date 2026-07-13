import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  Output,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import type { FormSchemaField, FormFieldType } from '../../../../../features/policies/policy-designer/models/designer.model';

@Component({
  standalone: true,
  selector: 'app-form-builder',
  imports: [CommonModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="builder">
      <div class="toolbar">
        <button type="button" (click)="addField()">Agregar campo</button>
      </div>

      <div
        class="field-list"
        (dragover)="onDragOver($event)"
      >
        @for (field of localFields(); track trackField($index, field); let i = $index) {
          <article
            class="field-card"
            draggable="true"
            (dragstart)="onDragStart(i)"
            (drop)="onDrop(i, $event)"
            (dragover)="onDragOver($event)"
          >
            <div class="drag-handle" aria-hidden="true">⋮⋮</div>
            <label>
              <span>Nombre</span>
              <input [(ngModel)]="field.fieldName" (ngModelChange)="emitChange()" />
            </label>
            <label>
              <span>Descripción</span>
              <input [(ngModel)]="field.description" (ngModelChange)="emitChange()" />
            </label>
            <label>
              <span>Tipo</span>
              <select [(ngModel)]="field.fieldType" (ngModelChange)="emitChange()">
                @for (type of fieldTypes; track type) {
                  <option [value]="type">{{ type }}</option>
                }
              </select>
            </label>
            <label class="checkbox">
              <input type="checkbox" [(ngModel)]="field.required" (ngModelChange)="emitChange()" />
              <span>Requerido</span>
            </label>
            <button type="button" class="remove" (click)="removeField(i)">Eliminar</button>
          </article>
        }
      </div>
    </section>
  `,
  styles: [`
    .builder { display: flex; flex-direction: column; gap: 10px; }
    .toolbar button, .remove {
      border: none; border-radius: 8px; padding: 8px 12px; cursor: pointer;
      background: var(--surface-container-high); color: var(--on-surface); font-family: Inter, sans-serif;
    }
    .field-list { display: flex; flex-direction: column; gap: 8px; }
    .field-card {
      display: grid; grid-template-columns: auto 1fr 1fr; gap: 8px; align-items: start;
      padding: 10px; border-radius: 10px; background: var(--surface-container-lowest);
    }
    .drag-handle { cursor: grab; color: var(--on-surface-variant); padding-top: 18px; }
    label { display: flex; flex-direction: column; gap: 4px; font-size: 0.78rem; color: var(--on-surface-variant); }
    label input, label select {
      border: none; border-radius: 8px; padding: 8px;
      background: var(--surface-container-high); color: var(--on-surface);
    }
    .checkbox { flex-direction: row; align-items: center; gap: 6px; }
    .remove { grid-column: 1 / -1; justify-self: end; background: color-mix(in srgb, var(--error) 15%, transparent); color: var(--error); }
  `],
})
export class FormBuilderComponent {
  readonly fieldTypes: FormFieldType[] = ['TEXT', 'NUMBER', 'DROPDOWN', 'CHECKBOX', 'FILE'];
  readonly localFields = signal<FormSchemaField[]>([]);
  private dragFromIndex: number | null = null;

  @Output() readonly fieldsChange = new EventEmitter<FormSchemaField[]>();

  @Input() set fields(value: FormSchemaField[]) {
    this.localFields.set([...(value ?? [])]);
  }

  addField(): void {
    this.localFields.update((list) => [
      ...list,
      { fieldName: `campo_${list.length + 1}`, description: 'Nuevo campo', fieldType: 'TEXT', required: false, options: [] },
    ]);
    this.emitChange();
  }

  removeField(index: number): void {
    this.localFields.update((list) => list.filter((_, i) => i !== index));
    this.emitChange();
  }

  onDragStart(index: number): void {
    this.dragFromIndex = index;
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
  }

  onDrop(targetIndex: number, event: DragEvent): void {
    event.preventDefault();
    if (this.dragFromIndex === null || this.dragFromIndex === targetIndex) {
      return;
    }
    this.localFields.update((list) => {
      const copy = [...list];
      const [moved] = copy.splice(this.dragFromIndex!, 1);
      copy.splice(targetIndex, 0, moved);
      return copy;
    });
    this.dragFromIndex = null;
    this.emitChange();
  }

  trackField(index: number, field: FormSchemaField): string {
    return `${field.fieldName}-${index}`;
  }

  emitChange(): void {
    this.fieldsChange.emit(this.localFields());
  }
}
