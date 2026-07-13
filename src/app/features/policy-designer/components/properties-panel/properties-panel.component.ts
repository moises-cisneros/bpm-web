import { ChangeDetectionStrategy, Component, effect, inject, signal, computed, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgDiagramSelectionService, NgDiagramModelService, Node } from 'ng-diagram';
import { BpmnNodeData, SwimlaneData, isSwimlane, TASK_TYPES, BpmnNodeType } from '../../models/bpmn.model';
import { DepartmentsService } from '../../../../features/departments/services/departments.service';
import { AsyncPipe } from '@angular/common';

import { SlaConfiguratorComponent } from './sla-configurator.component';
import { DocumentPermissionDropdownComponent } from './document-permission-dropdown.component';
import { DynamicFormBuilderComponent } from './dynamic-form-builder.component';
import { ConditionExpressionBuilderComponent } from './condition-expression-builder.component';

@Component({
  selector: 'app-properties-panel',
  standalone: true,
  imports: [
    FormsModule,
    AsyncPipe,
    SlaConfiguratorComponent,
    DocumentPermissionDropdownComponent,
    DynamicFormBuilderComponent,
    ConditionExpressionBuilderComponent
  ],
  templateUrl: './properties-panel.component.html',
  styleUrl: './properties-panel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PropertiesPanelComponent {
  private readonly selectionService = inject(NgDiagramSelectionService);
  protected readonly modelService = inject(NgDiagramModelService);
  private readonly departmentsService = inject(DepartmentsService);

  readonly selectedNode = computed(() => {
    const selected = this.selectionService.selection().nodes;
    return selected.length > 0 ? selected[0] : null;
  });

  readonly isSwimlane = computed(() => {
    const node = this.selectedNode();
    return node ? isSwimlane(node) : false;
  });

  readonly isTask = computed(() => {
    const node = this.selectedNode();
    return node ? TASK_TYPES.includes(node.type as any) : false;
  });

  readonly isDecision = computed(() => {
    const node = this.selectedNode();
    return node ? node.type === BpmnNodeType.ExclusiveGateway : false;
  });

  readonly departments$ = this.departmentsService.getDepartments();
  readonly pendingDepartmentId = signal<string>('');

  constructor() {
    effect(() => {
      const node = this.selectedNode();
      if (node && isSwimlane(node)) {
        this.pendingDepartmentId.set((node.data as SwimlaneData).departmentId || '');
      }
    }, { allowSignalWrites: true });
  }

  updateProperty(key: string, value: any): void {
    const node = this.selectedNode();
    if (!node) return;

    this.modelService.updateNodeData(node.id, {
      ...node.data,
      [key]: value
    });
  }

  saveDepartment(departmentsList: any[]): void {
    const node = this.selectedNode();
    if (!node || !isSwimlane(node)) return;

    const depId = this.pendingDepartmentId();
    const department = departmentsList.find(d => d.id === depId);

    this.modelService.updateNodeData(node.id, {
      ...node.data,
      departmentId: depId,
      departmentName: department ? department.name : '',
      label: department ? department.name : 'New Lane'
    });

    alert('Departamento asignado correctamente a la Swimlane.');
  }

  get conditions(): string[] {
    const data = this.selectedNode()?.data as BpmnNodeData | undefined;
    return Array.isArray(data?.['conditions']) && data['conditions'].length > 0 ? data['conditions'] as string[] : ['SI', 'NO'];
  }
}
