import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  Output,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient, HttpEventType } from '@angular/common/http';
import { environment } from '../../../../environments/environment';

@Component({
  standalone: true,
  selector: 'app-file-upload',
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="upload-shell">
      <label class="upload-label">
        <input
          type="file"
          [accept]="accept"
          [multiple]="multiple"
          [disabled]="uploading()"
          (change)="onFileSelected($event)"
        />
        <span>{{ label }}</span>
      </label>

      @if (uploading()) {
        <div class="progress-track" role="progressbar" [attr.aria-valuenow]="progress()">
          <div class="progress-fill" [style.width.%]="progress()"></div>
        </div>
        <p class="status">Subiendo… {{ progress() }}%</p>
      }

      @if (error()) {
        <p class="error">{{ error() }}</p>
      }
    </section>
  `,
  styles: [`
    .upload-shell { display: flex; flex-direction: column; gap: var(--space-2, 8px); }
    .upload-label {
      display: inline-flex; align-items: center; justify-content: center;
      padding: 10px 14px; border-radius: var(--radius-md, 8px);
      background: var(--surface-container-high); color: var(--on-surface);
      font-family: Inter, sans-serif; cursor: pointer;
    }
    .upload-label input { display: none; }
    .progress-track {
      height: 6px; border-radius: var(--radius-full, 9999px);
      background: var(--surface-container); overflow: hidden;
    }
    .progress-fill {
      height: 100%; background: var(--primary); transition: width 200ms ease;
    }
    .status { margin: 0; color: var(--on-surface-variant); font-size: 0.85rem; }
    .error { margin: 0; color: var(--error); font-size: 0.85rem; }
  `],
})
export class FileUploadComponent {
  private readonly http = inject(HttpClient);

  @Input() accept = '*/*';
  @Input() multiple = false;
  @Input() label = 'Seleccionar archivo';
  @Input() processInstanceId: string | null = null;
  @Input() uploadPath = '/api/v1/documents/upload';

  @Output() readonly uploaded = new EventEmitter<{ id: string; fileName: string; downloadUrl: string }>();
  @Output() readonly uploadFailed = new EventEmitter<string>();

  readonly uploading = signal(false);
  readonly progress = signal(0);
  readonly error = signal<string | null>(null);

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) {
      return;
    }

    this.error.set(null);
    this.uploading.set(true);
    this.progress.set(0);

    const formData = new FormData();
    formData.append('file', file);
    if (this.processInstanceId) {
      formData.append('processInstanceId', this.processInstanceId);
    }

    const url = `${environment.apiBaseUrl}${this.uploadPath}`;

    this.http.post<{ id: string; fileName: string; downloadUrl: string }>(url, formData, {
      reportProgress: true,
      observe: 'events',
    }).subscribe({
      next: (evt) => {
        if (evt.type === HttpEventType.UploadProgress && evt.total) {
          this.progress.set(Math.round((evt.loaded / evt.total) * 100));
        }
        if (evt.type === HttpEventType.Response && evt.body) {
          this.uploading.set(false);
          this.uploaded.emit(evt.body);
          input.value = '';
        }
      },
      error: () => {
        this.uploading.set(false);
        this.error.set('No fue posible subir el archivo.');
        this.uploadFailed.emit('upload_failed');
        input.value = '';
      },
    });
  }
}
