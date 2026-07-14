import {
  ChangeDetectionStrategy,
  Component,
  input,
  signal,
  inject,
  Output,
  EventEmitter,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../../environments/environment';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

@Component({
  standalone: true,
  selector: 'app-ai-command-panel',
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="panel" aria-label="Asistente de IA">
      <header>
        <h2>Asistente de Diseño</h2>
        <p>Conversa con la IA para editar el diagrama de políticas.</p>
      </header>

      <div class="chat-history">
        @for (msg of messages(); track $index) {
          <div class="message" [class.user]="msg.role === 'user'">
            <div class="bubble">{{ msg.content }}</div>
          </div>
        }
      </div>

      <div class="input-area">
        <textarea
          class="prompt"
          [value]="prompt()"
          [disabled]="busy()"
          (input)="prompt.set($any($event.target).value)"
          placeholder="Ej: agrega un nodo de aprobación en Legal"
          (keydown.enter)="$event.preventDefault(); submit()"
        ></textarea>

        <div class="actions">
          <button type="button" class="mic" [class.recording]="recording()" [disabled]="busy()" (click)="toggleRecording()">
            {{ recording() ? 'Detener' : 'Voz' }}
          </button>
          <button type="button" class="send" [disabled]="busy() || !canSubmit()" (click)="submit()">
            {{ busy() ? '...' : 'Enviar' }}
          </button>
        </div>
      </div>

      @if (error()) { <p class="error">{{ error() }}</p> }
    </section>
  `,
  styles: [`
    :host { display: block; position: relative; height: 100%; display: flex; flex-direction: column; }
    .panel { display: flex; flex-direction: column; height: 100%; padding: 14px; border-radius: 12px; background: var(--surface-container-low); }
    header h2 { margin: 0; font-family: Inter, sans-serif; font-size: 1rem; color: var(--on-surface); }
    header p { margin: 4px 0 10px; color: var(--on-surface-variant); font-size: 0.82rem; }
    
    .chat-history {
      flex: 1;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin-bottom: 12px;
      padding-right: 4px;
    }
    .message { display: flex; flex-direction: column; }
    .message.user { align-items: flex-end; }
    .message:not(.user) { align-items: flex-start; }
    .bubble {
      padding: 8px 12px;
      border-radius: 12px;
      font-size: 0.85rem;
      max-width: 90%;
      white-space: pre-wrap;
      font-family: Inter, sans-serif;
    }
    .message.user .bubble { background: var(--primary); color: var(--surface-container-lowest); }
    .message:not(.user) .bubble { background: var(--surface-container-high); color: var(--on-surface); }

    .input-area { display: flex; flex-direction: column; gap: 8px; }
    .prompt {
      width: 100%; min-height: 60px; resize: none; border: none; border-radius: 8px;
      padding: 10px; background: var(--surface-container-high); color: var(--on-surface);
      font-family: Inter, sans-serif;
    }
    .actions { display: flex; justify-content: flex-end; gap: 8px; }
    .mic, .send {
      border: none; border-radius: 8px; padding: 8px 12px; cursor: pointer; font-family: Inter, sans-serif;
    }
    .mic { background: var(--surface-container-high); color: var(--on-surface); }
    .mic.recording { background: var(--error); color: var(--surface-container-lowest); }
    .send { background: var(--primary); color: var(--surface-container-lowest); }
    .send:disabled, .mic:disabled { opacity: 0.6; cursor: not-allowed; }
    .error { color: var(--error); font-size: 0.85rem; margin-top: 8px; }
  `],
})
export class AiCommandPanelComponent {
  private readonly http = inject(HttpClient);
  private mediaRecorder: MediaRecorder | null = null;
  private audioChunks: Blob[] = [];

  readonly policyId = input.required<string>();
  
  // Mantenemos estas signals porque el padre podría usarlas para saber si bloquear la UI
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);

  readonly messages = signal<ChatMessage[]>([
    { role: 'assistant', content: '¡Hola! Soy tu asistente de diseño. Dime, ¿qué cambios quieres hacer en el diagrama?' }
  ]);
  
  readonly prompt = signal('');
  readonly recording = signal(false);

  canSubmit(): boolean {
    return this.prompt().trim().length > 0;
  }

  async submit(): Promise<void> {
    const value = this.prompt().trim();
    if (!value) return;

    this.prompt.set('');
    
    const newMessages = [...this.messages(), { role: 'user', content: value } as ChatMessage];
    this.messages.set(newMessages);

    await this.processChat(newMessages);
  }

  private async processChat(messages: ChatMessage[]) {
    this.busy.set(true);
    this.error.set(null);

    try {
      const response = await firstValueFrom(
        this.http.post<{ success: boolean; message: string; updated_node_ids: string[] }>(
          `${environment.apiBaseUrl}/ai/chat/message`,
          {
            policy_id: this.policyId(),
            messages: messages
          }
        )
      );

      if (response && response.success) {
         this.messages.set([...this.messages(), { role: 'assistant', content: response.message }]);
      } else {
         this.error.set('Error al procesar el mensaje.');
      }
    } catch (err) {
      console.error(err);
      this.error.set('Ocurrió un error de red al contactar al Agente IA.');
    } finally {
      this.busy.set(false);
    }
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
    this.busy.set(true);
    const formData = new FormData();
    formData.append('audio', blob, 'command.webm');
    try {
      const response = await firstValueFrom(
        this.http.post<{ text: string }>(
          `${environment.apiBaseUrl}/ai/voice/transcribe`,
          formData,
        ),
      );
      if (response?.text) {
        const text = response.text;
        const newMessages = [...this.messages(), { role: 'user', content: text } as ChatMessage];
        this.messages.set(newMessages);
        await this.processChat(newMessages);
      }
    } catch {
      this.error.set('Error transcribiendo audio.');
    } finally {
      this.busy.set(false);
    }
  }
}
