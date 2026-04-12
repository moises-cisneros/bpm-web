import { ChangeDetectionStrategy, Component, EventEmitter, Output, input, signal } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  standalone: true,
  selector: 'app-ai-chat',
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="chat-shell glass-panel" aria-label="Asistente IA de diagrama">
      <div class="chat-head">
        <h2>Asistente IA</h2>
        <p>Describe cambios de flujo en lenguaje natural.</p>
      </div>

      <label class="prompt-label" for="aiPrompt">Prompt</label>
      <textarea
        id="aiPrompt"
        class="prompt-input"
        [value]="prompt()"
        [disabled]="busy()"
        (input)="prompt.set($any($event.target).value)"
        placeholder="Ej: agrega un nodo de validación en Comercial después de Inspección"
      ></textarea>

      <div class="chat-actions">
        <button type="button" class="btn-primary" [disabled]="busy() || !canSubmit()" (click)="submitPrompt()">
          {{ busy() ? 'Procesando...' : 'Enviar a IA' }}
        </button>
      </div>

      <p class="error" *ngIf="error()">{{ error() }}</p>
      <p class="explanation" *ngIf="explanation()">{{ explanation() }}</p>
    </section>
  `,
  styles: [
    `
      :host { display: block; }
      .chat-shell { padding: 16px; border-radius: 16px; background: color-mix(in srgb, var(--surface-variant) 80%, transparent); backdrop-filter: blur(24px); box-shadow: 0 8px 32px color-mix(in srgb, var(--on-surface) 12%, transparent); }
      .chat-head h2 { margin: 0; font-family: Manrope, sans-serif; font-size: 1.15rem; letter-spacing: -0.02em; color: var(--on-surface); }
      .chat-head p { margin: 4px 0 12px; color: var(--on-surface-variant); font-family: Inter, sans-serif; font-size: 0.85rem; }
      .prompt-label { display: block; margin-bottom: 6px; color: var(--on-surface-variant); text-transform: uppercase; letter-spacing: 0.05em; font-size: 0.75rem; font-family: Inter, sans-serif; }
      .prompt-input { width: 100%; min-height: 120px; resize: vertical; border: none; border-radius: 12px; padding: 12px; color: var(--on-surface); background: var(--surface-container-high); font-family: Inter, sans-serif; box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--outline-variant) 15%, transparent); }
      .prompt-input:focus-visible { outline: none; box-shadow: 0 0 0 2px color-mix(in srgb, var(--primary-fixed) 55%, transparent); }
      .chat-actions { margin-top: 12px; display: flex; justify-content: flex-end; }
      .btn-primary { background: linear-gradient(135deg, var(--primary), var(--primary-container)); color: var(--surface-container-lowest); border: none; border-radius: 8px; padding: 10px 14px; font-family: Inter, sans-serif; }
      .btn-primary:disabled { opacity: 0.6; cursor: not-allowed; }
      .error { margin-top: 10px; color: var(--error); font-family: Inter, sans-serif; }
      .explanation { margin-top: 10px; color: var(--on-surface-variant); font-family: Inter, sans-serif; line-height: 1.4; }
    `,
  ],
})
export class AiChatComponent {
  readonly busy = input(false);
  readonly error = input<string | null>(null);
  readonly explanation = input<string | null>(null);

  readonly prompt = signal('');

  @Output() readonly promptRequested = new EventEmitter<string>();

  canSubmit(): boolean {
    return this.prompt().trim().length > 0;
  }

  submitPrompt(): void {
    const value = this.prompt().trim();
    if (!value) {
      return;
    }

    this.promptRequested.emit(value);
  }
}
