import { ChangeDetectionStrategy, Component, PLATFORM_ID, inject, OnInit, signal, OnDestroy } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { provideNgDiagram } from 'ng-diagram';
import { DiagramComponent } from '../diagram/diagram.component';
import { ElkLayoutService } from '../diagram/layout/elk-layout.service';
import { SwimlaneService } from '../diagram/swimlanes/swimlane.service';
import { PaletteComponent } from '../palette/palette.component';
import { ToolbarComponent } from '../toolbar/toolbar.component';
import { PropertiesPanelComponent } from '../properties-panel/properties-panel.component';
import { NgDiagramSyncService } from '../services/ng-diagram-sync.service';
import { Subject, takeUntil } from 'rxjs';
import { CollaborationIndicatorComponent } from '../../features/policy-designer/collaboration-indicator/collaboration-indicator.component';

@Component({
  selector: 'app-editor-page',
  standalone: true,
  imports: [
    ToolbarComponent, 
    PaletteComponent, 
    DiagramComponent, 
    PropertiesPanelComponent,
    CollaborationIndicatorComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [provideNgDiagram(), ElkLayoutService, SwimlaneService, NgDiagramSyncService],
  templateUrl: './editor-page.component.html',
  styleUrl: './editor-page.component.scss',
})
export class EditorPageComponent implements OnInit, OnDestroy {
  readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  
  private readonly route = inject(ActivatedRoute);
  private readonly syncService = inject(NgDiagramSyncService);

  readonly policyId = signal<string | null>(null);
  private readonly destroy$ = new Subject<void>();

  ngOnInit() {
    this.route.paramMap.pipe(takeUntil(this.destroy$)).subscribe(params => {
      const id = params.get('id');
      if (id && this.isBrowser) {
        this.policyId.set(id);
        this.syncService.bootstrap(id);
      }
    });
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
    this.syncService.disconnect();
  }
}
