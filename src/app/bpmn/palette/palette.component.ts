import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import {
  NgDiagramPaletteItemComponent,
  NgDiagramPaletteItemPreviewComponent,
  NgDiagramModelService
} from 'ng-diagram';
import { IconComponent } from '../../shared/icons/icon.component';
import { PALETTE, PALETTE_SECTIONS, type PaletteEntry } from '../model/palette-data';
import { StorageService, SavedDiagram } from '../services/storage.service';

@Component({
  selector: 'app-palette',
  standalone: true,
  imports: [IconComponent, NgDiagramPaletteItemComponent, NgDiagramPaletteItemPreviewComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './palette.component.html',
  styleUrl: './palette.component.scss',
})
export class PaletteComponent {
  protected readonly sections = PALETTE_SECTIONS;
  readonly storageService = inject(StorageService);
  private readonly modelService = inject(NgDiagramModelService);

  entriesFor(section: string): PaletteEntry[] {
    return PALETTE.filter((e) => e.section === section);
  }

  createNew(): void {
    const name = prompt("Nombre del nuevo diagrama:", "Nuevo Diagrama");
    if (!name) return;
    
    // Clear the current model
    this.modelService.deleteNodes(this.modelService.nodes().map(n => n.id));
    this.modelService.deleteEdges(this.modelService.edges().map(e => e.id));

    // Save as new diagram
    const id = Date.now().toString();
    this.storageService.saveDiagram(id, name, [], []);
  }

  loadDiagram(diagram: SavedDiagram): void {
    // Clear current
    this.modelService.deleteNodes(this.modelService.nodes().map(n => n.id));
    this.modelService.deleteEdges(this.modelService.edges().map(e => e.id));

    // Load new
    this.modelService.addNodes(diagram.nodes);
    this.modelService.addEdges(diagram.edges);
    
    this.storageService.setCurrentDiagramId(diagram.id);
  }

  deleteDiagram(id: string, event: Event): void {
    event.stopPropagation();
    if (confirm("¿Estás seguro de que deseas eliminar este diagrama?")) {
      this.storageService.deleteDiagram(id);
    }
  }
}
