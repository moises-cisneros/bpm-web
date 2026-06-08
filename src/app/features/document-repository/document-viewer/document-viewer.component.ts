import { ChangeDetectionStrategy, Component, Input, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { EtherpadIframeComponent } from '../etherpad-iframe/etherpad-iframe.component';
import { ConfirmationDialogService } from '../../../shared/components/confirmation-dialog/confirmation-dialog.service';

export type DocPermission = 'NONE' | 'VIEW_ONLY' | 'VIEW_EDIT' | 'FULL_ACCESS';

@Component({
  standalone: true,
  selector: 'app-document-viewer',
  imports: [CommonModule, EtherpadIframeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="viewer">
      @if (permission() !== 'NONE') {
        @if (isEtherpad()) {
          <app-etherpad-iframe 
            [padUrl]="url()" 
            [userName]="userName" 
            [readOnly]="permission() === 'VIEW_ONLY'">
          </app-etherpad-iframe>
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
    .viewer { width: 100%; min-height: 420px; background: var(--surface-container-low); border-radius: 12px; overflow: hidden; display: flex; flex-direction: column; }
    iframe, img { width: 100%; height: 100%; min-height: 420px; border: none; object-fit: contain; }
    p { padding: 16px; color: var(--on-surface-variant); font-family: Inter, sans-serif; }
    app-etherpad-iframe { flex: 1; display: block; width: 100%; height: 100%; min-height: 420px; }
  `],
})
export class DocumentViewerComponent {
  private sanitizer = inject(DomSanitizer);
  private dialog = inject(ConfirmationDialogService);

  @Input({ required: true }) set documentUrl(value: string) {
    this.url.set(value);
  }
  @Input({ required: true }) set mimeType(value: string) {
    this.mimeTypeValue.set(value);
  }
  @Input({ required: true }) set documentPermission(value: DocPermission) {
    this.permission.set(value);
    if (value === 'NONE') {
      this.dialog.toastError('No tienes permisos para visualizar este documento.');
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
}
