import { Component, input, output, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { Customer } from '../services/customer.service';
import { LucideChevronDown, LucideChevronUp } from '@lucide/angular';

@Component({
  standalone: true,
  selector: 'app-customer',
  imports: [CommonModule, LucideChevronDown, LucideChevronUp, DatePipe],
  templateUrl: './customer.component.html',
  styleUrl: './customer.component.scss'
})
export class CustomerComponent {
  readonly customers = input<Customer[]>([]);
  readonly loading = input<boolean>(true);

  expandedCustomerId = signal<string | null>(null);

  toggleExpand(clientId: string) {
    if (this.expandedCustomerId() === clientId) {
      this.expandedCustomerId.set(null);
    } else {
      this.expandedCustomerId.set(clientId);
    }
  }

  isOverdue(dateString: string): boolean {
    return new Date(dateString).getTime() < Date.now();
  }
}
