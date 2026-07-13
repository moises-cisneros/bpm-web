import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface CustomerProcess {
  processId: string;
  policyName: string;
  status: string; // 'EN_PROCESO', 'PENDIENTE', 'TERMINADA'
  expectedEndDate: string;
  assignedOfficialName: string | null;
}

export interface Customer {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  tramites: CustomerProcess[];
}

@Injectable({ providedIn: 'root' })
export class CustomerService {
  private readonly http = inject(HttpClient);

  getCustomers(): Observable<Customer[]> {
    return this.http.get<Customer[]>('/api/v1/customers');
  }

  getCustomerProcesses(customerId: string): Observable<CustomerProcess[]> {
    return this.http.get<CustomerProcess[]>(`/api/v1/customers/${customerId}/processes`);
  }
}
