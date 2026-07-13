import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CustomerService, Customer } from '../services/customer.service';
import { CustomerComponent } from '../components/customer.component';

@Component({
  standalone: true,
  selector: 'app-customer-page',
  imports: [CommonModule, CustomerComponent],
  template: `
    <app-customer 
      [customers]="customers()"
      [loading]="loading()">
    </app-customer>
  `,
  styles: [`
    :host { display: block; height: 100%; }
  `]
})
export class CustomerPageComponent implements OnInit {
  private customerService = inject(CustomerService);

  customers = signal<Customer[]>([]);
  loading = signal<boolean>(true);

  ngOnInit() {
    this.loadCustomers();
  }

  loadCustomers() {
    this.loading.set(true);
    this.customerService.getCustomers().subscribe({
      next: (data) => {
        this.customers.set(data);
        this.loading.set(false);
      },
      error: () => {
        // Mock data fallback for dev
        this.customers.set([
          {
            id: '1',
            firstName: 'Juan',
            lastName: 'Pérez',
            email: 'juan.perez@empresa.com',
            phone: '+123456789',
            tramites: [
              { 
                processId: 'p123456789', 
                policyName: 'Licencia Comercial', 
                status: 'EN_PROCESO', 
                expectedEndDate: new Date(Date.now() + 86400000).toISOString(),
                assignedOfficialName: 'Ana Gomez'
              },
              { 
                processId: 'p987654321', 
                policyName: 'Renovación Anual', 
                status: 'PENDIENTE', 
                expectedEndDate: new Date(Date.now() - 86400000).toISOString(),
                assignedOfficialName: null
              },
              { 
                processId: 'p112233445', 
                policyName: 'Registro Inicial', 
                status: 'TERMINADA', 
                expectedEndDate: new Date(Date.now() - 586400000).toISOString(),
                assignedOfficialName: 'Luis Perez'
              }
            ]
          },
          {
            id: '2',
            firstName: 'Empresa',
            lastName: 'XYZ',
            email: 'contacto@xyz.com',
            phone: '+987654321',
            tramites: []
          }
        ]);
        this.loading.set(false);
      }
    });
  }
}
