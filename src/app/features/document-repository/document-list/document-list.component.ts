import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Input,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DocumentsService } from '../services/documents.service';
import type { DocumentRecord } from '../../../features/document-repository/models/document.model';

@Component({
  standalone: true,
  selector: 'app-document-list',
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="list">
      <h2>Documentos del trámite</h2>
      @if (loading()) {
        <p>Cargando…</p>
      } @else {
        <ul>
          @for (doc of documents(); track doc.id) {
            <li>
              <span>{{ doc.fileName }} ({{ formatSize(doc.sizeBytes) }})</span>
              <button type="button" (click)="download(doc)">Descargar</button>
            </li>
          }
        </ul>
      }
    </section>
  `,
  styles: [`
    .list { font-family: Inter, sans-serif; }
    ul { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 8px; }
    li { display: flex; justify-content: space-between; align-items: center; padding: 10px; border-radius: 8px; background: var(--surface-container-low); }
    button { border: none; border-radius: 8px; padding: 6px 10px; background: var(--primary); color: var(--surface-container-lowest); cursor: pointer; }
  `],
})
export class DocumentListComponent implements OnInit {
  private readonly docs = inject(DocumentsService);
  private readonly destroyRef = inject(DestroyRef);

  @Input({ required: true }) processInstanceId!: string;

  readonly documents = signal<DocumentRecord[]>([]);
  readonly loading = signal(true);

  ngOnInit(): void {
    this.docs.listByProcess(this.processInstanceId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (items) => {
          this.documents.set(items);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });
  }

  download(doc: DocumentRecord): void {
    if (doc.downloadUrl) {
      window.open(doc.downloadUrl, '_blank');
      return;
    }

    this.docs.getSignedDownloadUrl(doc.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(({ url }) => window.open(url, '_blank'));
  }

  formatSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
}
