import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface CustomerProcess {
  processId: string;
  policyName: string;
  status: string;
  expectedEndDate: string;
}

export interface Customer {
  clientId: string;
  clientName: string;
  clientEmail: string;
  isActive: boolean;
  activeProcesses: CustomerProcess[];
  completedProcesses: CustomerProcess[];
}

@Injectable({ providedIn: 'root' })
export class CustomerService {
  private readonly http = inject(HttpClient);

  getCustomers(): Observable<Customer[]> {
    return this.http.get<Customer[]>('/api/customers');
  }

  getCustomerProcesses(customerId: string): Observable<CustomerProcess[]> {
    return this.http.get<CustomerProcess[]>(`/api/customers/${customerId}/processes`);
  }
}
