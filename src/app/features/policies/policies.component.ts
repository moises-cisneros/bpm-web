import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';

@Component({
  standalone: true,
  selector: 'app-policies',
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="view">
      <h2>Políticas</h2>
      <p>Ingresa un ID real para abrir el editor de diagrama.</p>

      <label>
        <span>Policy ID</span>
        <input [value]="policyId()" (input)="policyId.set($any($event.target).value)" placeholder="6640b2c3e5d1f9b2e3f5a7b8" />
      </label>

      <button type="button" (click)="openEditor()" [disabled]="!policyId().trim()">Abrir editor</button>
    </section>
  `,
  styles: [
    `
      .view { min-height: calc(100vh - 24px); border-radius: 14px; padding: 22px; background: var(--surface-container-low); display: flex; flex-direction: column; gap: 10px; }
      h2 { margin: 0; font-size: 1.3rem; font-family: Manrope, sans-serif; color: var(--on-surface); }
      p, span { color: var(--on-surface-variant); font-family: Inter, sans-serif; }
      label { display: flex; flex-direction: column; gap: 6px; max-width: 420px; }
      input { border: none; border-radius: 10px; background: var(--surface-container-high); padding: 10px 12px; color: var(--on-surface); font-family: Inter, sans-serif; }
      button { width: fit-content; border: none; border-radius: 8px; padding: 10px 14px; background: linear-gradient(135deg, var(--primary), var(--primary-container)); color: var(--surface-container-lowest); font-family: Inter, sans-serif; }
      button:disabled { opacity: 0.6; cursor: not-allowed; }
    `,
  ],
})
export class PoliciesComponent {
  private readonly router = inject(Router);
  readonly policyId = signal('');

  async openEditor(): Promise<void> {
    const id = this.policyId().trim();
    if (!id) return;
    await this.router.navigate(['/policies', id, 'editor']);
  }
}
