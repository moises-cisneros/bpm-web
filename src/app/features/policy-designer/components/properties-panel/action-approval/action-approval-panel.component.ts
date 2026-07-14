import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SlaConfiguratorComponent } from '../sla-configurator/sla-configurator.component';
import { DocumentPermissionDropdownComponent } from '../document-permission-dropdown/document-permission-dropdown.component';
import { DynamicFormBuilderComponent } from '../dynamic-form-builder/dynamic-form-builder.component';
import type { FormSchemaField } from '../../../models/designer.model';

@Component({
  selector: 'app-action-approval-panel',
  standalone: true,
  imports: [
    CommonModule,
    SlaConfiguratorComponent,
    DocumentPermissionDropdownComponent,
    DynamicFormBuilderComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './action-approval-panel.component.html',
  styleUrl: './action-approval-panel.component.scss'
})
export class ActionApprovalPanelComponent {
  @Input() slaHours = 24;
  @Input() documentPermission = 'VIEW_EDIT';
  @Input() formSchema: FormSchemaField[] = [];
  @Output() readonly updateProperty = new EventEmitter<{ key: string, value: any }>();
}
