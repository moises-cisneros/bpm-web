import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FileUploadComponent } from '../../shared/components/file-upload/file-upload.component';
import { DocumentListComponent } from '../document-repository/document-list/document-list.component';
import { DocumentViewerComponent } from '../document-repository/document-viewer/document-viewer.component';

@Component({
  standalone: true,
  selector: 'app-documents-page',
  imports: [CommonModule, FileUploadComponent, DocumentListComponent, DocumentViewerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page">
      <h1>Documentos del trámite</h1>
      <app-file-upload
        [processInstanceId]="processInstanceId()"
        (uploaded)="onUploaded($event)"
      ></app-file-upload>
      <app-document-list [processInstanceId]="processInstanceId()"></app-document-list>
      <app-document-viewer *ngIf="previewUrl()" [documentUrl]="previewUrl()" [mimeType]="previewMime()" [documentPermission]="documentPermission()"></app-document-viewer>
    </section>
  `,
  styles: [`
    .page { padding: 16px; display: flex; flex-direction: column; gap: 16px; font-family: Inter, sans-serif; }
  `],
})
export class DocumentsPageComponent {
  readonly processInstanceId = signal('active-process');
  readonly previewUrl = signal('');
  readonly previewMime = signal('application/pdf');
  readonly documentPermission = signal<any>({});

  onUploaded(event: { downloadUrl: string }): void {
    this.previewUrl.set(event.downloadUrl);
    this.previewMime.set('application/pdf');
  }
}
