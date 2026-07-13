import { Component, ChangeDetectionStrategy, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Department } from '../../models/department.model';

@Component({
  standalone: true,
  selector: 'app-department-list',
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './department-list.component.html',
  styleUrl: './department-list.component.scss'
})
export class DepartmentListComponent {
  readonly departments = input<Department[]>([]);
  readonly loading = input<boolean>(true);
  readonly error = input<string | null>(null);

  readonly delete = output<Department>();
  readonly edit = output<Department>();
  readonly create = output<void>();
}
