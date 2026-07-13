import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-document-permission-dropdown',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label class="field">
      <span>Nivel de Acceso Documental</span>
      <select [value]="permission" (change)="onChange($any($event.target).value)" [disabled]="disabled">
        <option value="VIEW_ONLY">Solo ver (VIEW_ONLY)</option>
        <option value="VIEW_EDIT">Ver y modificar (VIEW_EDIT)</option>
        <option value="FULL_ACCESS">Acceso completo (FULL_ACCESS)</option>
        <option value="NO_ACCESS">Sin acceso (NO_ACCESS)</option>
      </select>
    </label>
  `,
  styles: [`
    .field { display: flex; flex-direction: column; gap: 6px; margin-top: 8px; }
    .field span { color: var(--on-surface-variant); text-transform: uppercase; letter-spacing: 0.05em; font-size: 0.72rem; font-family: Inter, sans-serif; }
    select { border: none; border-radius: 10px; background: var(--surface-container-high); color: var(--on-surface); padding: 10px 12px; font-family: Manrope, sans-serif; }
    select:focus-visible { outline: none; box-shadow: 0 0 0 2px color-mix(in srgb, var(--primary-fixed) 55%, transparent); }
    select:disabled { opacity: 0.5; cursor: not-allowed; }
  `]
})
export class DocumentPermissionDropdownComponent {
  @Input() permission: string = 'VIEW_ONLY';
  @Input() disabled: boolean = false;
  @Output() readonly permissionChange = new EventEmitter<string>();

  onChange(value: string): void {
    this.permissionChange.emit(value);
  }
}
