import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import {
  NgDiagramBaseEdgeComponent,
  NgDiagramBaseEdgeLabelComponent,
  NgDiagramModelService,
  type Edge,
  type NgDiagramEdgeTemplate,
  type Point,
} from 'ng-diagram';
import { BpmnEdgeKind, type BpmnEdgeData } from '../../../../models/bpmn.model';
import { InlineEditableLabel } from '../inline-editable-label';

/**
 * Renders every BPMN connection. Stroke style + arrowheads are chosen from
 * `edge.data.kind`:
 *   · sequence     — solid line, filled arrow
 *   · message      — dashed line, open circle → open arrow
 *   · association  — dotted line, no arrowhead
 * The referenced marker ids are defined once in the diagram host template.
 * The mid-edge label is editable inline (double-click the edge).
 */
@Component({
  selector: 'app-bpmn-edge',
  standalone: true,
  imports: [NgDiagramBaseEdgeComponent, NgDiagramBaseEdgeLabelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './bpmn-edge.component.html',
  styleUrl: './bpmn-edge.component.scss',
})
export class BpmnEdgeComponent
  extends InlineEditableLabel
  implements NgDiagramEdgeTemplate<BpmnEdgeData>
{
  private readonly model = inject(NgDiagramModelService);

  edge = input.required<Edge<BpmnEdgeData>>();

  protected readonly label = computed(() => this.edge().data?.label ?? '');

  protected readonly customEdge = computed(() => {
    const edge = this.edge();
    const kind = this.kind();

    if (kind !== BpmnEdgeKind.Interrupting) {
      return edge;
    }

    const { sourcePosition, targetPosition } = edge;
    if (!sourcePosition || !targetPosition) {
      return edge;
    }

    const points = this.generateLightningPoints(sourcePosition, targetPosition);

    return {
      ...edge,
      points,
      routing: 'polyline',
      routingMode: 'manual' as const,
    };
  });

  private generateLightningPoints(sourcePosition: Point, targetPosition: Point): Point[] {
    const startX = sourcePosition.x;
    const startY = sourcePosition.y;
    const endX = targetPosition.x;
    const endY = targetPosition.y;

    const distance = Math.sqrt(Math.pow(endX - startX, 2) + Math.pow(endY - startY, 2));
    const angle = Math.atan2(endY - startY, endX - startX);
    
    // Create a zigzag pattern
    const points: Point[] = [{ x: startX, y: startY }];
    
    const segments = Math.max(3, Math.floor(distance / 20));
    const amplitude = 12; // zigzag width
    
    for (let i = 1; i < segments; i++) {
      const t = i / segments;
      const baseX = startX + (endX - startX) * t;
      const baseY = startY + (endY - startY) * t;
      
      // alternate left and right of the straight line
      const offset = (i % 2 === 0 ? amplitude : -amplitude);
      const perpAngle = angle + Math.PI / 2;
      
      const x = baseX + Math.cos(perpAngle) * offset;
      const y = baseY + Math.sin(perpAngle) * offset;
      
      points.push({ x, y });
    }
    
    points.push({ x: endX, y: endY });
    return points;
  }

  /** An empty value removes the label. */
  protected override readonly allowEmpty = true;

  /** A fresh label stays hidden until the engine measures it. */
  protected override readonly editorVisible = computed(
    () => !!this.edge().measuredLabels?.length,
  );

  protected saveLabel(label: string): void {
    this.model.updateEdgeData(this.edge().id, {
      ...this.edge().data,
      label: label || undefined,
    });
  }

  private readonly kind = computed<BpmnEdgeKind>(
    () => (this.edge().data?.kind ?? BpmnEdgeKind.Sequence) as BpmnEdgeKind,
  );

  protected readonly dasharray = computed(() => {
    switch (this.kind()) {
      case BpmnEdgeKind.Message:
        return '6 4';
      case BpmnEdgeKind.Association:
        return '1 4';
      case BpmnEdgeKind.Interrupting:
        return '10 4 2 4'; // Distinct dash pattern for zigzag/interrupting
      default:
        return undefined;
    }
  });

  protected readonly sourceArrow = computed(() =>
    this.kind() === BpmnEdgeKind.Message ? 'bpmn-msg-start' : undefined,
  );

  protected readonly targetArrow = computed(() => {
    switch (this.kind()) {
      case BpmnEdgeKind.Message:
        return 'bpmn-msg-end';
      case BpmnEdgeKind.Association:
        return undefined;
      case BpmnEdgeKind.ObjectFlow:
        return 'bpmn-seq-arrow'; // Standard arrow for Object Flow
      case BpmnEdgeKind.Interrupting:
        return 'bpmn-seq-arrow';
      default:
        return 'bpmn-seq-arrow';
    }
  });
}
