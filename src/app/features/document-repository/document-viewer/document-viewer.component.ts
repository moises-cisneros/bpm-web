import { ChangeDetectionStrategy, Component, Input, signal } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  standalone: true,
  selector: 'app-document-viewer',
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="viewer">
      @if (isPdf()) {
        <iframe [src]="safeUrl()" title="Visor PDF"></iframe>
      } @else if (isImage()) {
        <img [src]="url()" alt="Documento" />
      } @else {
        <p>Vista previa no disponible para este tipo de archivo.</p>
      }
    </section>
  `,
  styles: [`
    .viewer { width: 100%; min-height: 420px; background: var(--surface-container-low); border-radius: 12px; overflow: hidden; }
    iframe, img { width: 100%; height: 100%; min-height: 420px; border: none; object-fit: contain; }
    p { padding: 16px; color: var(--on-surface-variant); font-family: Inter, sans-serif; }
  `],
})
export class DocumentViewerComponent {
  @Input({ required: true }) set documentUrl(value: string) {
    this.url.set(value);
  }
  @Input({ required: true }) set mimeType(value: string) {
    this.mimeTypeValue.set(value);
  }

  readonly url = signal('');
  readonly mimeTypeValue = signal('application/pdf');

  isPdf(): boolean {
    return this.mimeTypeValue().includes('pdf');
  }

  isImage(): boolean {
    return this.mimeTypeValue().startsWith('image/');
  }

  safeUrl(): string {
    return this.url();
  }
}
