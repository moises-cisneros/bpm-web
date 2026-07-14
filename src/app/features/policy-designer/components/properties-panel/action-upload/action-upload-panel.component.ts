import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SlaConfiguratorComponent } from '../sla-configurator/sla-configurator.component';
import { DocumentPermissionDropdownComponent } from '../document-permission-dropdown/document-permission-dropdown.component';

@Component({
  selector: 'app-action-upload-panel',
  standalone: true,
  imports: [
    CommonModule,
    SlaConfiguratorComponent,
    DocumentPermissionDropdownComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './action-upload-panel.component.html',
  styleUrl: './action-upload-panel.component.scss'
})
export class ActionUploadPanelComponent {
  @Input() slaHours = 24;
  @Input() documentPermission = 'VIEW_EDIT';
  @Output() readonly updateProperty = new EventEmitter<{ key: string, value: any }>();
}
