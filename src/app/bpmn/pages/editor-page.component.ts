import { ChangeDetectionStrategy, Component, PLATFORM_ID, inject, OnInit, signal, OnDestroy, effect, Injector } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { NgDiagramModelService, provideNgDiagram } from 'ng-diagram';
import { DiagramComponent } from '../diagram/diagram.component';
import { ElkLayoutService } from '../diagram/layout/elk-layout.service';
import { SwimlaneService } from '../diagram/swimlanes/swimlane.service';
import { PaletteComponent } from '../palette/palette.component';
import { ToolbarComponent } from '../toolbar/toolbar.component';
import { PropertiesPanelComponent } from '../properties-panel/properties-panel.component';
import { PoliciesService } from '../../core/api/policies.service';
import { DiagramSyncService } from '../../core/stomp/diagram-sync.service';
import { Subject, takeUntil } from 'rxjs';
import { mapBackendToNgDiagram, mapNgDiagramToBackend } from '../model/diagram-mapper';

@Component({
  selector: 'app-editor-page',
  standalone: true,
  imports: [ToolbarComponent, PaletteComponent, DiagramComponent, PropertiesPanelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [provideNgDiagram(), ElkLayoutService, SwimlaneService],
  templateUrl: './editor-page.component.html',
  styleUrl: './editor-page.component.scss',
})
export class EditorPageComponent implements OnInit, OnDestroy {
  readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  
  private readonly route = inject(ActivatedRoute);
  private readonly policiesService = inject(PoliciesService);
  private readonly modelService = inject(NgDiagramModelService);
  private readonly diagramSyncService = inject(DiagramSyncService);
  private readonly injector = inject(Injector);

  readonly policyId = signal<string | null>(null);
  private readonly destroy$ = new Subject<void>();
  private syncEffectRef: any;

  ngOnInit() {
    this.route.paramMap.pipe(takeUntil(this.destroy$)).subscribe(params => {
      const id = params.get('id');
      if (id && this.isBrowser) {
        this.policyId.set(id);
        this.loadPolicy(id);
      }
    });
  }

  private loadPolicy(id: string) {
    this.diagramSyncService.beginInitialization();
    
    // Initial fetch of draft diagram
    this.policiesService.getDraftPolicyDiagram(id).subscribe({
      next: (diagram) => {
        this.modelService.deleteNodes(this.modelService.nodes().map(n => n.id));
        this.modelService.deleteEdges(this.modelService.edges().map(e => e.id));
        
        if (diagram) {
          const mapped = mapBackendToNgDiagram(diagram);
          this.modelService.addNodes(mapped.nodes);
          this.modelService.addEdges(mapped.edges);
        }

        this.diagramSyncService.endInitialization();

        // Listen for local ng-diagram changes and push them using an effect
        if (this.syncEffectRef) {
          this.syncEffectRef.destroy();
        }
        
        this.syncEffectRef = effect(() => {
          const nodes = this.modelService.nodes();
          const edges = this.modelService.edges();
          if (this.diagramSyncService.isInitializing) return;
          
          const mapped = mapNgDiagramToBackend(nodes as any[], edges as any[]);
          this.diagramSyncService.publishLocalChange(id, {
            nodes: mapped.nodes,
            edges: mapped.edges,
            isClearAll: false,
            applyChanges: true
          });
        }, { injector: this.injector });

        // Listen to remote changes from STOMP
        this.diagramSyncService.remoteChanges$(id).pipe(takeUntil(this.destroy$)).subscribe((snapshot) => {
          this.diagramSyncService.applyRemoteChange(id, snapshot, (payload) => {
            const remoteMapped = mapBackendToNgDiagram(payload);
            // Replace local state with remote state
            this.modelService.deleteNodes(this.modelService.nodes().map(n => n.id));
            this.modelService.deleteEdges(this.modelService.edges().map(e => e.id));
            this.modelService.addNodes(remoteMapped.nodes);
            this.modelService.addEdges(remoteMapped.edges);
          });
        });
      },
      error: (err) => {
        console.error('Error loading diagram', err);
        this.diagramSyncService.endInitialization();
      }
    });
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
    if (this.syncEffectRef) {
      this.syncEffectRef.destroy();
    }
    this.diagramSyncService.disconnect();
  }
}
