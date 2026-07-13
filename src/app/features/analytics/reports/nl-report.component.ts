import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AnalyticsService } from '../../../core/api/analytics.service';
import type { NlReportResponse } from '../../../shared/models/analytics.models';

@Component({
  standalone: true,
  selector: 'app-nl-report',
  imports: [CommonModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page">
      <h1>Reportes por lenguaje natural</h1>

      <textarea [(ngModel)]="prompt" placeholder="Describe el reporte que necesitas"></textarea>

      <div class="actions">
        <button type="button" [disabled]="busy() || recording()" (click)="toggleRecording()">
          {{ recording() ? 'Detener voz' : 'Grabar voz' }}
        </button>
        <button type="button" [disabled]="busy() || !prompt.trim()" (click)="generate()">
          {{ busy() ? 'Generando…' : 'Generar reporte' }}
        </button>
        <button type="button" [disabled]="!report()" (click)="exportCsv()">Exportar CSV</button>
      </div>

      @if (report()) {
        <table>
          <thead>
            <tr>
              @for (col of report()!.columns; track col) {
                <th>{{ col }}</th>
              }
            </tr>
          </thead>
          <tbody>
            @for (row of report()!.rows; track $index) {
              <tr>
                @for (col of report()!.columns; track col) {
                  <td>{{ row[col] }}</td>
                }
              </tr>
            }
          </tbody>
        </table>
      }
    </section>
  `,
  styles: [`
    .page { padding: 16px; font-family: Inter, sans-serif; }
    textarea { width: 100%; min-height: 100px; border: none; border-radius: 8px; padding: 10px; background: var(--surface-container-high); color: var(--on-surface); margin-bottom: 10px; }
    .actions { display: flex; gap: 8px; margin-bottom: 16px; }
    button { border: none; border-radius: 8px; padding: 8px 12px; background: var(--primary); color: var(--surface-container-lowest); cursor: pointer; }
    table { width: 100%; border-collapse: collapse; background: var(--surface-container-lowest); border-radius: 12px; overflow: hidden; }
    th, td { padding: 8px 10px; border-bottom: 1px solid var(--outline-variant); text-align: left; }
  `],
})
export class NlReportComponent {
  private readonly analytics = inject(AnalyticsService);

  prompt = '';
  readonly busy = signal(false);
  readonly recording = signal(false);
  readonly report = signal<NlReportResponse | null>(null);

  private mediaRecorder: MediaRecorder | null = null;
  private audioChunks: Blob[] = [];
  private audioBase64 = '';

  async generate(): Promise<void> {
    this.busy.set(true);
    try {
      const response = await firstValueFrom(
        this.analytics.generateNlReport({ prompt: this.prompt, audioBase64: this.audioBase64 || undefined }),
      );
      this.report.set(response);
    } finally {
      this.busy.set(false);
    }
  }

  async toggleRecording(): Promise<void> {
    if (this.recording()) {
      this.mediaRecorder?.stop();
      this.recording.set(false);
      return;
    }

    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    this.audioChunks = [];
    this.mediaRecorder = new MediaRecorder(stream);
    this.mediaRecorder.ondataavailable = (evt) => {
      if (evt.data.size > 0) this.audioChunks.push(evt.data);
    };
    this.mediaRecorder.onstop = () => {
      stream.getTracks().forEach((track) => track.stop());
      const blob = new Blob(this.audioChunks, { type: 'audio/webm' });
      const reader = new FileReader();
      reader.onload = () => {
        this.audioBase64 = String(reader.result ?? '').split(',')[1] ?? '';
      };
      reader.readAsDataURL(blob);
    };
    this.mediaRecorder.start();
    this.recording.set(true);
  }

  exportCsv(): void {
    const data = this.report();
    if (!data) return;

    const header = data.columns.join(',');
    const rows = data.rows.map((row) =>
      data.columns.map((col) => JSON.stringify(row[col] ?? '')).join(','),
    );
    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'reporte.csv';
    link.click();
    URL.revokeObjectURL(url);
  }
}
