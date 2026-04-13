import { NgZone } from '@angular/core';
import * as go from 'gojs';

/**
 * Inicializa y configura el `go.Diagram` estrictamente fuera de la NgZone.
 * El consumer debe llamar a `initDiagram(zone, div)` desde un componente y
 * mantener la referencia retornada.
 */
export function initDiagram(zone: NgZone, div: HTMLDivElement): go.Diagram {
  return zone.runOutsideAngular(() => {
    const token = (name: string, fallback: string): string => {
      const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
      return value || fallback;
    };

    const surface = token('--surface', '#f9f9ff');
    const surfaceLow = token('--surface-container-low', '#f0f3ff');
    const surfaceContainer = token('--surface-container', '#e7eeff');
    const surfaceLowest = token('--surface-container-lowest', '#ffffff');
    const onSurface = token('--on-surface', '#1a1c22');
    const onSurfaceVariant = token('--on-surface-variant', '#44474f');
    const tertiary = token('--on-tertiary-container', '#b56a00');
    const outline = token('--outline-variant', '#c4c7d0');

    const diagram = new go.Diagram(div);

    // Configuracion basica segura: fondo, escalado inicial y undo manager
    diagram.initialAutoScale = go.Diagram.Uniform;
    diagram.allowDrop = true;
    diagram.model = new go.GraphLinksModel({
      nodeKeyProperty: 'id',
      linkKeyProperty: 'id',
    });
    diagram.undoManager.isEnabled = true;
    diagram.toolManager.draggingTool.isGridSnapEnabled = true;

    diagram.groupTemplateMap.add(
      'SWIMLANE',
      new go.Group('Spot', {
        locationSpot: go.Spot.TopLeft,
        ungroupable: false,
        computesBoundsAfterDrag: true,
        handlesDragDropForMembers: true,
      })
        .add(
          new go.Panel('Auto')
            .add(
              new go.Shape('Rectangle', {
                fill: surfaceContainer,
                stroke: null,
                minSize: new go.Size(220, 560),
              }).bind('fill', 'departmentName', (_, obj) => {
                const index = Math.abs(String(obj.part?.data?.departmentName ?? '').length) % 2;
                return index === 0 ? surfaceContainer : surfaceLow;
              }),
            )
            .add(
              new go.Placeholder({
                padding: new go.Margin(56, 14, 14, 14),
              }),
            ),
        )
        .add(
          new go.Panel('Auto', {
            alignment: go.Spot.TopCenter,
            alignmentFocus: go.Spot.TopCenter,
          })
            .add(
              new go.Shape('RoundedRectangle', {
                fill: surfaceLowest,
                stroke: null,
                parameter1: 8,
              }),
            )
            .add(
              new go.TextBlock({
                margin: new go.Margin(8, 12, 8, 12),
                font: '600 13px Inter, sans-serif',
                stroke: onSurface,
              }).bind('text', 'departmentName'),
            ),
        ),
    );

    diagram.nodeTemplateMap.add(
      'ACTION',
      new go.Node('Auto', {
        locationSpot: go.Spot.Center,
      })
        .bindTwoWay('location', 'loc', go.Point.parse, go.Point.stringify)
        .add(
          new go.Shape('RoundedRectangle', {
            stroke: null,
            parameter1: 10,
            fill: surfaceLowest,
            minSize: new go.Size(160, 56),
          }).bind('fill', 'departmentName', (value) => {
            const hash = String(value ?? '').length % 3;
            if (hash === 1) return surfaceContainer;
            if (hash === 2) return surfaceLow;
            return surfaceLowest;
          }),
        )
        .add(
          new go.TextBlock({
            margin: 12,
            font: '600 13px Inter, sans-serif',
            stroke: onSurface,
            editable: false,
          }).bindTwoWay('text', 'label'),
        ),
    );

    diagram.nodeTemplateMap.add(
      'DECISION',
      new go.Node('Auto', {
        locationSpot: go.Spot.Center,
      })
        .bindTwoWay('location', 'loc', go.Point.parse, go.Point.stringify)
        .add(
          new go.Shape('Diamond', {
            fill: surfaceLowest,
            stroke: tertiary,
            strokeWidth: 2,
            desiredSize: new go.Size(110, 84),
          }),
        )
        .add(
          new go.TextBlock({
            margin: 10,
            font: '600 12px Inter, sans-serif',
            stroke: onSurface,
            textAlign: 'center',
          }).bindTwoWay('text', 'label'),
        ),
    );

    diagram.nodeTemplateMap.add(
      'START',
      new go.Node('Auto')
        .bindTwoWay('location', 'loc', go.Point.parse, go.Point.stringify)
        .add(
          new go.Shape('Circle', {
            fill: surfaceLow,
            stroke: null,
            desiredSize: new go.Size(62, 62),
          }),
        )
        .add(new go.TextBlock({ font: '600 12px Inter, sans-serif', stroke: onSurface }).bindTwoWay('text', 'label')),
    );

    diagram.nodeTemplateMap.add(
      'END',
      new go.Node('Auto')
        .bindTwoWay('location', 'loc', go.Point.parse, go.Point.stringify)
        .add(
          new go.Shape('Circle', {
            fill: surfaceLow,
            stroke: onSurfaceVariant,
            strokeWidth: 2,
            desiredSize: new go.Size(62, 62),
          }),
        )
        .add(new go.TextBlock({ font: '600 12px Inter, sans-serif', stroke: onSurface }).bindTwoWay('text', 'label')),
    );

    diagram.linkTemplate = new go.Link({ routing: go.Routing.AvoidsNodes, curve: go.Curve.Bezier, corner: 12 })
      .add(new go.Shape({ stroke: outline, strokeWidth: 2 }))
      .add(new go.Shape({ toArrow: 'Standard', stroke: null, fill: outline }));

    // Ajustes visuales minimos
    const diagramDiv = diagram.div;
    if (diagramDiv) {
      diagramDiv.style.background = surface;
    }

    return diagram;
  });
}
