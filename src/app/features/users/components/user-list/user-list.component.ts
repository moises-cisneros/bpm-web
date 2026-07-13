import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AdminUserRecord } from '../../../departments/services/user-admin.service';

@Component({
  standalone: true,
  selector: 'app-user-list',
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './user-list.component.html',
  styleUrl: './user-list.component.scss'
})
export class UserListComponent {
  readonly users = input<AdminUserRecord[]>([]);
  readonly loading = input<boolean>(true);

  readonly create = output<void>();
  readonly edit = output<AdminUserRecord>();
  readonly deactivate = output<AdminUserRecord>();
  readonly reactivate = output<AdminUserRecord>();
}
