import { Component, ChangeDetectionStrategy, EventEmitter, Output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  standalone: true,
  selector: 'app-popover-json',
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="popover" *ngIf="isOpen()">
      <header>
        <h3>Esquema JSON del nodo</h3>
        <button class="close" (click)="close()">x</button>
      </header>
      <textarea [value]="jsonText()" (input)="jsonText.set($any($event.target).value)"></textarea>
      <footer>
        <button (click)="onSave()" class="btn-primary">Guardar</button>
      </footer>
    </div>
  `,
  styles: [
    `
      .popover { width:420px; background:var(--surface-container-lowest); padding:16px; border-radius:8px; box-shadow:0 8px 32px color-mix(in srgb,var(--on-surface) 8%, transparent); }
      header { display:flex; justify-content:space-between; align-items:center; }
      textarea { width:100%; height:220px; margin-top:12px; background:var(--surface-container-high); border-radius:8px; padding:12px; }
      footer { display:flex; justify-content:flex-end; margin-top:12px; }
      .close { background:transparent; border:none; font-size:16px; }
      .btn-primary { background: linear-gradient(135deg,var(--primary),var(--primary-container)); color:white; padding:8px 12px; border-radius:8px; }
    `,
  ],
})
export class PopoverJsonComponent {
  readonly isOpen = signal(false);
  readonly jsonText = signal<string>('');

  @Output() readonly save = new EventEmitter<string>();

  open(initialJson = ''): void {
    this.jsonText.set(initialJson);
    this.isOpen.set(true);
  }

  close(): void {
    this.isOpen.set(false);
  }

  onSave(): void {
    this.save.emit(this.jsonText());
    this.close();
  }
}
