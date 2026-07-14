import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-document-permission-dropdown',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './document-permission-dropdown.component.html',
  styleUrl: './document-permission-dropdown.component.scss'
})
export class DocumentPermissionDropdownComponent {
  @Input() permission: string = 'VIEW_ONLY';
  @Input() disabled: boolean = false;
  @Output() readonly permissionChange = new EventEmitter<string>();

  onChange(value: string): void {
    this.permissionChange.emit(value);
  }
}
