import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  Output,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import type { FormSchemaField } from '../../models/designer.model';
import { DynamicFormBuilderComponent } from '../properties-panel/dynamic-form-builder/dynamic-form-builder.component';

@Component({
  standalone: true,
  selector: 'app-node-panel',
  imports: [CommonModule, DynamicFormBuilderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (selectedNodeId()) {
      <aside class="node-panel">
        <h2>{{ selectedNodeLabel() }}</h2>
        <p class="meta">Tipo: {{ selectedNodeType() }}</p>
        <app-dynamic-form-builder
          [schema]="fields()"
          (schemaChange)="onFieldsChange($event)"
        ></app-dynamic-form-builder>
      </aside>
    } @else {
      <aside class="node-panel empty">
        <p>Selecciona un nodo para configurar su formulario.</p>
      </aside>
    }
  `,
  styles: [`
    .node-panel {
      padding: 14px; border-radius: 12px; background: var(--surface-container-low);
      height: 100%; overflow: auto;
    }
    .node-panel.empty { display: flex; align-items: center; justify-content: center; color: var(--on-surface-variant); }
    h2 { margin: 0 0 4px; font-family: Inter, sans-serif; font-size: 1rem; color: var(--on-surface); }
    .meta { margin: 0 0 12px; color: var(--on-surface-variant); font-size: 0.82rem; }
  `],
})
export class NodePanelComponent {
  readonly selectedNodeId = signal<string | null>(null);
  readonly selectedNodeLabel = signal('');
  readonly selectedNodeType = signal('');
  readonly fields = signal<FormSchemaField[]>([]);

  @Output() readonly schemaUpdated = new EventEmitter<{ nodeId: string; formSchema: FormSchemaField[] }>();

  @Input() set selectedNode(value: { id: string; label: string; type: string; formSchema: FormSchemaField[] } | null) {
    if (!value) {
      this.selectedNodeId.set(null);
      return;
    }
    this.selectedNodeId.set(value.id);
    this.selectedNodeLabel.set(value.label);
    this.selectedNodeType.set(value.type);
    this.fields.set([...(value.formSchema ?? [])]);
  }

  onFieldsChange(fields: FormSchemaField[]): void {
    const nodeId = this.selectedNodeId();
    if (!nodeId) return;
    this.fields.set(fields);
    this.schemaUpdated.emit({ nodeId, formSchema: fields });
  }
}
