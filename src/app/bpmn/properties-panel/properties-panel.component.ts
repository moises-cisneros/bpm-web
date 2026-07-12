import { ChangeDetectionStrategy, Component, effect, inject, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgDiagramSelectionService, NgDiagramModelService, Node } from 'ng-diagram';
import { BpmnNodeData, SwimlaneData, isSwimlane } from '../model/bpmn.model';
import { DepartmentsService } from '../../core/api/departments.service';
import { StorageService } from '../services/storage.service';
import { AsyncPipe, DatePipe } from '@angular/common';

@Component({
  selector: 'app-properties-panel',
  standalone: true,
  imports: [FormsModule, AsyncPipe, DatePipe],
  templateUrl: './properties-panel.component.html',
  styleUrl: './properties-panel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PropertiesPanelComponent {
  private readonly selectionService = inject(NgDiagramSelectionService);
  readonly modelService = inject(NgDiagramModelService);
  readonly storageService = inject(StorageService);
  private readonly departmentsService = inject(DepartmentsService);

  readonly selectedNode = signal<Node<BpmnNodeData | SwimlaneData> | null>(null);
  
  // Computed states
  readonly isSwimlane = computed(() => isSwimlane(this.selectedNode()));
  readonly currentDiagram = computed(() => {
    const id = this.storageService.currentDiagramId();
    if (!id) return null;
    return this.storageService.savedDiagrams().find(d => d.id === id);
  });
  
  // Departments observable
  readonly departments$ = this.departmentsService.getDepartments();

  // Temporary state for the dropdown before pressing "Save"
  pendingDepartmentId = signal<string>('');

  constructor() {
    effect(() => {
      const selection = this.selectionService.selection();
      if (selection.nodes.length === 1) {
        const node = selection.nodes[0] as Node<BpmnNodeData | SwimlaneData>;
        this.selectedNode.set(node);
        if (isSwimlane(node)) {
           this.pendingDepartmentId.set((node.data as SwimlaneData).departmentId || '');
        }
      } else {
        this.selectedNode.set(null);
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
    
    this.selectedNode.set({
      ...node,
      data: {
        ...node.data,
        [key]: value
      }
    } as Node<BpmnNodeData | SwimlaneData>);
  }

  saveDepartment(departmentsList: any[]): void {
    const node = this.selectedNode();
    if (!node || !isSwimlane(node)) return;

    const depId = this.pendingDepartmentId();
    const department = departmentsList.find(d => d.id === depId);
    
    this.updateProperty('departmentId', depId);
    this.updateProperty('departmentName', department ? department.name : '');
    
    alert('Departamento asignado correctamente a la Swimlane.');
  }
}
