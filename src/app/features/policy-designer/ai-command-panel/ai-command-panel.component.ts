import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Output,
  input,
  signal,
  inject,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';

@Component({
  standalone: true,
  selector: 'app-ai-command-panel',
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="panel" aria-label="Comandos IA de diagrama">
      <header>
        <h2>Comandos IA</h2>
        <p>Texto o voz para modificar el diagrama.</p>
      </header>

      <textarea
        class="prompt"
        [value]="prompt()"
        [disabled]="busy()"
        (input)="prompt.set($any($event.target).value)"
        placeholder="Ej: agrega un nodo de aprobación en Legal"
      ></textarea>

      <div class="actions">
        <button type="button" class="mic" [class.recording]="recording()" [disabled]="busy()" (click)="toggleRecording()">
          {{ recording() ? 'Detener' : 'Grabar voz' }}
        </button>
        <button type="button" class="send" [disabled]="busy() || !canSubmit()" (click)="submit()">
          {{ busy() ? 'Procesando…' : 'Ejecutar' }}
        </button>
      </div>

      @if (error()) { <p class="error">{{ error() }}</p> }
      @if (explanation()) { <p class="hint">{{ explanation() }}</p> }
    </section>

    @if (busy()) {
      <div class="overlay" aria-live="polite">
        <div class="spinner"></div>
        <p>IA procesando comando…</p>
      </div>
    }
  `,
  styles: [`
    :host { display: block; position: relative; }
    .panel { padding: 14px; border-radius: 12px; background: var(--surface-container-low); }
    header h2 { margin: 0; font-family: Inter, sans-serif; font-size: 1rem; color: var(--on-surface); }
    header p { margin: 4px 0 10px; color: var(--on-surface-variant); font-size: 0.82rem; }
    .prompt {
      width: 100%; min-height: 90px; resize: vertical; border: none; border-radius: 8px;
      padding: 10px; background: var(--surface-container-high); color: var(--on-surface);
      font-family: Inter, sans-serif;
    }
    .actions { margin-top: 10px; display: flex; justify-content: flex-end; gap: 8px; }
    .mic, .send {
      border: none; border-radius: 8px; padding: 8px 12px; cursor: pointer; font-family: Inter, sans-serif;
    }
    .mic { background: var(--surface-container-high); color: var(--on-surface); }
    .mic.recording { background: var(--error); color: var(--surface-container-lowest); }
    .send { background: var(--primary); color: var(--surface-container-lowest); }
    .send:disabled, .mic:disabled { opacity: 0.6; cursor: not-allowed; }
    .error { color: var(--error); font-size: 0.85rem; }
    .hint { color: var(--on-surface-variant); font-size: 0.85rem; }
    .overlay {
      position: absolute; inset: 0; background: color-mix(in srgb, var(--on-surface) 35%, transparent);
      display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px;
      border-radius: 12px; z-index: 2;
    }
    .spinner {
      width: 32px; height: 32px; border-radius: 50%;
      border: 3px solid var(--surface-container-high);
      border-top-color: var(--primary);
      animation: spin 0.8s linear infinite;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
  `],
})
export class AiCommandPanelComponent {
  private readonly http = inject(HttpClient);
  private mediaRecorder: MediaRecorder | null = null;
  private audioChunks: Blob[] = [];

  readonly busy = input(false);
  readonly error = input<string | null>(null);
  readonly explanation = input<string | null>(null);

  readonly prompt = signal('');
  readonly recording = signal(false);

  @Output() readonly commandRequested = new EventEmitter<string>();
  @Output() readonly audioCommandRequested = new EventEmitter<Blob>();

  canSubmit(): boolean {
    return this.prompt().trim().length > 0;
  }

  submit(): void {
    const value = this.prompt().trim();
    if (!value) return;
    this.commandRequested.emit(value);
  }

  async toggleRecording(): Promise<void> {
    if (this.recording()) {
      this.stopRecording();
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      return;
    }

    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    this.audioChunks = [];
    this.mediaRecorder = new MediaRecorder(stream);
    this.mediaRecorder.ondataavailable = (evt) => {
      if (evt.data.size > 0) {
        this.audioChunks.push(evt.data);
      }
    };
    this.mediaRecorder.onstop = () => {
      const blob = new Blob(this.audioChunks, { type: 'audio/webm' });
      stream.getTracks().forEach((track) => track.stop());
      this.audioCommandRequested.emit(blob);
      void this.transcribeAudio(blob);
    };
    this.mediaRecorder.start();
    this.recording.set(true);
  }

  private stopRecording(): void {
    this.mediaRecorder?.stop();
    this.recording.set(false);
  }

  private async transcribeAudio(blob: Blob): Promise<void> {
    const formData = new FormData();
    formData.append('audio', blob, 'command.webm');
    try {
      const response = await firstValueFrom(
        this.http.post<{ text: string }>(
          `${environment.apiBaseUrl}/api/v1/ai/voice/transcribe`,
          formData,
        ),
      );
      if (response?.text) {
        this.prompt.set(response.text);
        this.commandRequested.emit(response.text);
      }
    } catch {
      this.commandRequested.emit('[audio-command]');
    }
  }
}
