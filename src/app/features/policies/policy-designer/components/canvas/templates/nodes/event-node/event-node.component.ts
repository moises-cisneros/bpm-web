import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NgDiagramNodeSelectedDirective, NgDiagramPortComponent } from 'ng-diagram';
import { IconComponent } from '../../../../../../../../shared/icons/icon.component';
import { BpmnElementNode } from '../bpmn-element-node';

/**
 * BPMN events — circles with semantic strokes (start=thin, end=thick,
 * intermediate=double). Labels are placed externally by default.
 */
@Component({
  selector: 'app-event-node',
  standalone: true,
  imports: [NgDiagramPortComponent, NgDiagramNodeSelectedDirective, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './event-node.component.html',
  styleUrl: './event-node.component.scss',
})
export class EventNodeComponent extends BpmnElementNode { }
