import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, EventEmitter, NgZone, Output, ViewChild, inject } from '@angular/core';
import * as go from 'gojs';
import { initDiagram } from './gojs-config/diagram-factory';
import type { DiagramUpdatePayload, DiagramNode, DiagramEdge } from '../../../shared/models/realtime.models';
import { DiagramCommandService } from '../../../core/api/diagram-command.service';
import type { DiagramCommand } from '../../../shared/models/diagram-command.models';

@Component({
  standalone: true,
  selector: 'app-canvas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div #diagramHost class="diagram-host" aria-label="Diagrama BPM"></div>`,
  styles: [
    `
      :host { display:block; min-height: 420px; background: var(--surface-container); border-radius: 12px; }
      .diagram-host { width: 100%; height: 100%; min-height: 420px; }
    `,
  ],
})
export class CanvasComponent implements AfterViewInit {
  @ViewChild('diagramHost', { static: true }) private readonly hostRef!: ElementRef<HTMLDivElement>;

  private readonly zone = inject(NgZone);
  private readonly commandService = inject(DiagramCommandService);
  private diagram: go.Diagram | null = null;
  private isApplyingRemoteChange = false;

  @Output() readonly localChange = new EventEmitter<DiagramUpdatePayload>();

  ngAfterViewInit(): void {
    this.diagram = initDiagram(this.zone, this.hostRef.nativeElement);

    this.zone.runOutsideAngular(() => {
      this.diagram?.addModelChangedListener((event) => {
        if (!event.isTransactionFinished || this.isApplyingRemoteChange) {
          return;
        }

        const snapshot = this.getSnapshot();
        if (!snapshot) {
          return;
        }

        this.zone.run(() => {
          this.localChange.emit(snapshot);
        });
      });
    });
  }

  applyExternalChanges(payload: DiagramUpdatePayload): void {
    if (!this.diagram) {
      return;
    }

    this.isApplyingRemoteChange = true;
    this.zone.runOutsideAngular(() => {
      const model = this.diagram?.model as go.GraphLinksModel;
      if (!model) {
        return;
      }

      model.startTransaction('remote-sync');
      model.nodeDataArray = payload.nodes as unknown as object[];
      model.linkDataArray = payload.edges as unknown as object[];
      model.commitTransaction('remote-sync');
    });
    this.isApplyingRemoteChange = false;
  }

  applyDiagramCommands(commands: DiagramCommand[]): void {
    if (!this.diagram || commands.length === 0) {
      return;
    }

    this.commandService.execute(this.diagram, commands);
  }

  private getSnapshot(): DiagramUpdatePayload | null {
    if (!this.diagram) {
      return null;
    }

    const model = this.diagram.model as go.GraphLinksModel;
    return {
      nodes: [...(model.nodeDataArray as unknown as DiagramNode[])],
      edges: [...(model.linkDataArray as unknown as DiagramEdge[])],
    };
  }
}
