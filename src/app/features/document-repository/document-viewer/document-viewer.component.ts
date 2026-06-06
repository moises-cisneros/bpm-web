import { ChangeDetectionStrategy, Component, Input, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import Swal from 'sweetalert2';

export type DocPermission = 'NONE' | 'VIEW_ONLY' | 'VIEW_EDIT' | 'FULL_ACCESS';

@Component({
  standalone: true,
  selector: 'app-document-viewer',
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="viewer">
      @if (permission() !== 'NONE') {
        @if (isEtherpad()) {
          <iframe [src]="etherpadSafeUrl()" title="Editor Colaborativo"></iframe>
        } @else if (isPdf()) {
          <iframe [src]="safeUrl()" title="Visor PDF"></iframe>
        } @else if (isImage()) {
          <img [src]="url()" alt="Documento" />
        } @else {
          <p>Vista previa no disponible para este tipo de archivo.</p>
        }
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
  private sanitizer = inject(DomSanitizer);

  @Input({ required: true }) set documentUrl(value: string) {
    this.url.set(value);
  }
  @Input({ required: true }) set mimeType(value: string) {
    this.mimeTypeValue.set(value);
  }
  @Input({ required: true }) set documentPermission(value: DocPermission) {
    this.permission.set(value);
    if (value === 'NONE') {
      Swal.fire({
        title: 'Acceso Denegado',
        text: 'No tienes permisos para visualizar este documento.',
        icon: 'error',
        confirmButtonText: 'Entendido'
      });
    }
  }
  @Input() userName: string = 'Funcionario';

  readonly url = signal('');
  readonly mimeTypeValue = signal('application/pdf');
  readonly permission = signal<DocPermission>('VIEW_ONLY');

  isPdf(): boolean {
    return this.mimeTypeValue().includes('pdf');
  }

  isImage(): boolean {
    return this.mimeTypeValue().startsWith('image/');
  }

  isEtherpad(): boolean {
    return this.url().includes('p/');
  }

  safeUrl(): SafeResourceUrl {
    return this.sanitizer.bypassSecurityTrustResourceUrl(this.url());
  }

  etherpadSafeUrl(): SafeResourceUrl {
    let finalUrl = this.url();
    if (this.permission() === 'VIEW_ONLY') {
      finalUrl += '?readOnly=true&showChat=false';
    } else if (this.permission() === 'VIEW_EDIT' || this.permission() === 'FULL_ACCESS') {
      const name = encodeURIComponent(this.userName);
      finalUrl += `?userName=${name}&showChat=true`;
    }
    return this.sanitizer.bypassSecurityTrustResourceUrl(finalUrl);
  }
}
