import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NgDiagramService, NgDiagramViewportService, NgDiagramModelService } from 'ng-diagram';
import { ThemeService } from '../../../../../core/theme.service';
import { IconComponent } from '../../../../../shared/icons/icon.component';
import { SwimlaneService } from '../canvas/swimlanes/swimlane.service';
import { PoliciesService } from '../../../../../core/api/policies.service';
import { ActivatedRoute, Router } from '@angular/router';
import { mapNgDiagramToBackend } from '../../models/diagram-mapper';

@Component({
  selector: 'app-toolbar',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './toolbar.component.html',
  styleUrl: './toolbar.component.scss',
})
export class ToolbarComponent {
  private readonly swimlanes = inject(SwimlaneService);
  private readonly viewport = inject(NgDiagramViewportService);
  private readonly diagram = inject(NgDiagramService);
  private readonly modelService = inject(NgDiagramModelService);
  protected readonly theme = inject(ThemeService);
  private readonly policiesService = inject(PoliciesService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly ready = this.diagram.isInitialized;
  protected readonly laying = signal(false);

  private get currentDiagramId(): string | null {
    // Navigate up to find the :id param from policies/:id/editor
    let current = this.route;
    while (current.parent) {
      if (current.snapshot.paramMap.has('id')) {
        return current.snapshot.paramMap.get('id');
      }
      current = current.parent;
    }
    return this.route.snapshot.paramMap.get('id');
  }

  async runLayout(): Promise<void> {
    if (this.laying()) return;
    this.laying.set(true);
    try {
      await this.swimlanes.runLayout();
    } finally {
      this.laying.set(false);
    }
  }

  fit(): void {
    this.viewport.zoomToFit({ padding: 60 });
  }

  toggleTheme(): void {
    this.theme.toggle();
  }

  backToDashboard(): void {
    // regresar al dashboard
    this.router.navigate(['/policies']);
  }

  saveCurrent(): void {
    if (!this.validateDiagram()) return;

    const currentId = this.currentDiagramId;
    if (!currentId) {
      alert("No hay una política seleccionada.");
      return;
    }

    const mapped = mapNgDiagramToBackend(this.modelService.nodes() as any[], this.modelService.edges() as any[]);

    this.policiesService.updateDraftPolicyDiagram(currentId, {
      nodes: mapped.nodes,
      edges: mapped.edges,
      isClearAll: false
    }).subscribe({
      next: () => alert(`Diagrama guardado en el backend correctamente.`),
      error: () => alert('Error al guardar el diagrama en el backend.')
    });
  }

  exportCurrent(): void {
    if (!this.validateDiagram()) return;

    const currentId = this.currentDiagramId;
    if (!currentId) {
      alert("Guarda el diagrama antes de exportar.");
      return;
    }
    const diagramData = {
      id: currentId,
      name: 'Exported Policy',
      nodes: this.modelService.nodes(),
      edges: this.modelService.edges()
    };
    this.exportJson(diagramData);
  }

  private validateDiagram(): boolean {
    const swimlanes = this.modelService.nodes().filter(n => n.type === 'bpmn-swimlane');
    const invalidSwimlanes = swimlanes.filter(s => !(s.data as any)['departmentId']);

    if (invalidSwimlanes.length > 0) {
      alert(`No se puede guardar/exportar: Hay ${invalidSwimlanes.length} Swimlane(s) sin un departamento asignado. Por favor asígnalos desde el panel de propiedades.`);
      return false;
    }
    return true;
  }

  async importFile(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    if (!input.files?.length) return;

    try {
      const diagram = await this.importJson(input.files[0]);
      this.modelService.deleteNodes(this.modelService.nodes().map(n => n.id));
      this.modelService.deleteEdges(this.modelService.edges().map(e => e.id));
      this.modelService.addNodes(diagram.nodes);
      this.modelService.addEdges(diagram.edges);
      alert(`Diagrama importado correctamente.`);
    } catch (e) {
      alert("Error al importar el archivo JSON.");
    }
    input.value = '';
  }

  private exportJson(diagram: any): void {
    if (typeof document === 'undefined') return;
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(diagram, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", `${diagram.name.replace(/\s+/g, '_')}.json`);
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  }

  private importJson(file: File): Promise<any> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const json = JSON.parse(event.target?.result as string);
          if (json.nodes && json.edges) {
            resolve(json);
          } else {
            reject(new Error("Invalid diagram format"));
          }
        } catch (e) {
          reject(e);
        }
      };
      reader.onerror = (error) => reject(error);
      reader.readAsText(file);
    });
  }
}
