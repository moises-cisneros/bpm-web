import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NgDiagramService, NgDiagramViewportService, NgDiagramModelService } from 'ng-diagram';
import { ThemeService } from '../../core/theme.service';
import { IconComponent } from '../../shared/icons/icon.component';
import { SwimlaneService } from '../diagram/swimlanes/swimlane.service';
import { StorageService } from '../services/storage.service';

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
  readonly storageService = inject(StorageService);
  protected readonly theme = inject(ThemeService);

  protected readonly ready = this.diagram.isInitialized;
  protected readonly laying = signal(false);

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

  saveCurrent(): void {
    if (!this.validateDiagram()) return;

    const currentId = this.storageService.currentDiagramId();
    const diagrams = this.storageService.savedDiagrams();
    let name = 'Diagrama Guardado';

    if (currentId) {
      const current = diagrams.find(d => d.id === currentId);
      if (current) name = current.name;
    } else {
      const inputName = prompt('Nombre para guardar:', 'Nuevo Diagrama');
      if (!inputName) return;
      name = inputName;
    }

    const id = currentId || Date.now().toString();
    this.storageService.saveDiagram(id, name, this.modelService.nodes(), this.modelService.edges());
    alert(`Diagrama '${name}' guardado correctamente.`);
  }

  exportCurrent(): void {
    if (!this.validateDiagram()) return;

    const currentId = this.storageService.currentDiagramId();
    if (!currentId) {
      alert("Guarda el diagrama antes de exportar.");
      return;
    }
    const diagram = this.storageService.savedDiagrams().find(d => d.id === currentId);
    if (diagram) {
      // Ensure we export the latest state
      diagram.nodes = this.modelService.nodes();
      diagram.edges = this.modelService.edges();
      this.storageService.exportJson(diagram);
    }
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
      const diagram = await this.storageService.importJson(input.files[0]);
      this.modelService.deleteNodes(this.modelService.nodes().map(n => n.id));
      this.modelService.deleteEdges(this.modelService.edges().map(e => e.id));
      this.modelService.addNodes(diagram.nodes);
      this.modelService.addEdges(diagram.edges);
      this.storageService.setCurrentDiagramId(diagram.id);
      alert(`Diagrama '${diagram.name}' importado correctamente.`);
    } catch (e) {
      alert("Error al importar el archivo JSON.");
    }
    input.value = '';
  }
}
