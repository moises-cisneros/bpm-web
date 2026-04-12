import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, NgZone, ViewChild, inject } from '@angular/core';
import type { Diagram } from 'gojs';
import { initDiagram } from './gojs-config/diagram-factory';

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
  private diagram: Diagram | null = null;

  ngAfterViewInit(): void {
    this.diagram = initDiagram(this.zone, this.hostRef.nativeElement);
  }
}
