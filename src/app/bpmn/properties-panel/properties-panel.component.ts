import { ChangeDetectionStrategy, Component, effect, inject, signal, computed, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgDiagramSelectionService, NgDiagramModelService, Node } from 'ng-diagram';
import { BpmnNodeData, SwimlaneData, isSwimlane } from '../model/bpmn.model';
import { DepartmentsService } from '../../core/api/departments.service';
import { AsyncPipe } from '@angular/common';

@Component({
  selector: 'app-properties-panel',
  standalone: true,
  imports: [FormsModule, AsyncPipe],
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
    
    this.updateProperty('departmentId', depId);
    this.updateProperty('departmentName', department ? department.name : '');
    this.updateProperty('label', department ? department.name : 'New Lane');
    
    alert('Departamento asignado correctamente a la Swimlane.');
  }
}
