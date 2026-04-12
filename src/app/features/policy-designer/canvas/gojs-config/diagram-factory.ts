import { NgZone } from '@angular/core';
import * as go from 'gojs';

/**
 * Inicializa y configura el `go.Diagram` estrictamente fuera de la NgZone.
 * El consumer debe llamar a `initDiagram(zone, div)` desde un componente y
 * mantener la referencia retornada.
 */
export function initDiagram(zone: NgZone, div: HTMLDivElement): go.Diagram {
  return zone.runOutsideAngular(() => {
    const diagram = new go.Diagram(div);

    // Configuración básica segura: fondo, escalado inicial y undo manager
    diagram.initialAutoScale = go.Diagram.Uniform;
    diagram.allowDrop = true;
    diagram.model = new go.GraphLinksModel();
    diagram.undoManager.isEnabled = true;

    // Ajustes visuales mínimos — templates deben residir en node-templates.ts
    const diagramDiv = diagram.div;
    if (diagramDiv) {
      diagramDiv.style.background = getComputedStyle(document.documentElement).getPropertyValue('--surface') || '#f9f9ff';
    }

    return diagram;
  });
}
