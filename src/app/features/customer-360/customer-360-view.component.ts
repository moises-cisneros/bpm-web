import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { CustomerService, Customer, CustomerProcess } from './services/customer.service';
import { LucideChevronDown, LucideChevronUp } from '@lucide/angular';

@Component({
  standalone: true,
  selector: 'app-customer-360-view',
  imports: [CommonModule, LucideChevronDown, LucideChevronUp, DatePipe],
  template: `
    <section class="page">
      <header>
        <h2>Visión 360 del Cliente</h2>
        <p>Supervisión gerencial de clientes y sus trámites activos</p>
      </header>

      @if (loading()) {
        <div class="loading-state">Cargando clientes...</div>
      } @else {
        <div class="table-container">
          <table class="master-table">
            <thead>
              <tr>
                <th></th>
                <th>Cliente</th>
                <th>Email</th>
                <th>Estado</th>
                <th>Trámites Activos</th>
              </tr>
            </thead>
            <tbody>
              @for (customer of customers(); track customer.clientId) {
                <tr class="master-row" [class.expanded]="expandedCustomerId() === customer.clientId" (click)="toggleExpand(customer.clientId)">
                  <td class="expand-cell">
                    <svg *ngIf="expandedCustomerId() === customer.clientId" lucideChevronUp aria-hidden="true" style="width: 20px; height: 20px;"></svg>
                    <svg *ngIf="expandedCustomerId() !== customer.clientId" lucideChevronDown aria-hidden="true" style="width: 20px; height: 20px;"></svg>
                  </td>
                  <td class="font-medium">{{ customer.clientName }}</td>
                  <td>{{ customer.clientEmail }}</td>
                  <td>
                    <span class="status-badge" [class.active]="customer.isActive">
                      {{ customer.isActive ? 'Activo' : 'Inactivo' }}
                    </span>
                  </td>
                  <td>
                    <span class="count-badge">{{ customer.activeProcesses.length }}</span>
                  </td>
                </tr>
                @if (expandedCustomerId() === customer.clientId) {
                  <tr class="detail-row">
                    <td colspan="5">
                      <div class="detail-container">
                        <h4>Trámites en Curso</h4>
                        @if (customer.activeProcesses.length === 0) {
                          <p class="empty-state">No hay trámites activos para este cliente.</p>
                        } @else {
                          <table class="detail-table">
                            <thead>
                              <tr>
                                <th>ID Trámite</th>
                                <th>Política</th>
                                <th>Estado</th>
                                <th>SLA (Fin Esperado)</th>
                              </tr>
                            </thead>
                            <tbody>
                              @for (proc of customer.activeProcesses; track proc.processId) {
                                <tr>
                                  <td class="id-cell">{{ proc.processId | slice:0:8 }}...</td>
                                  <td>{{ proc.policyName }}</td>
                                  <td>
                                    <span class="proc-status" [class.active]="proc.status === 'ACTIVE'">{{ proc.status }}</span>
                                  </td>
                                  <td>
                                    <span class="date-badge" [class.overdue]="isOverdue(proc.expectedEndDate)">
                                      {{ proc.expectedEndDate | date:'medium' }}
                                    </span>
                                  </td>
                                </tr>
                              }
                            </tbody>
                          </table>
                        }
                      </div>
                    </td>
                  </tr>
                }
              }
            </tbody>
          </table>
        </div>
      }
    </section>
  `,
  styles: [`
    .page { padding: 24px; font-family: Inter, sans-serif; background: var(--surface-container-lowest); border-radius: 12px; }
    header { margin-bottom: 24px; }
    h2 { margin: 0; color: var(--on-surface); font-family: Manrope, sans-serif; font-size: 1.5rem; }
    header p { margin: 4px 0 0; color: var(--on-surface-variant); font-size: 0.875rem; }
    
    .loading-state { padding: 40px; text-align: center; color: var(--on-surface-variant); }
    
    .table-container { background: var(--surface-container); border-radius: 12px; overflow: hidden; border: 1px solid var(--outline-variant); }
    table { width: 100%; border-collapse: collapse; text-align: left; }
    th { padding: 16px; font-weight: 600; color: var(--on-surface-variant); border-bottom: 1px solid var(--outline-variant); font-size: 0.875rem; }
    td { padding: 16px; border-bottom: 1px solid var(--outline-variant); color: var(--on-surface); font-size: 0.875rem; }
    
    .master-row { cursor: pointer; transition: background-color 0.2s; }
    .master-row:hover { background-color: var(--surface-container-high); }
    .master-row.expanded { background-color: var(--surface-container-high); }
    .expand-cell { width: 48px; text-align: center; color: var(--on-surface-variant); }
    
    .font-medium { font-weight: 500; }
    
    .status-badge { display: inline-flex; padding: 4px 10px; border-radius: 9999px; font-size: 0.75rem; font-weight: 500; background: var(--surface-container-highest); color: var(--on-surface-variant); }
    .status-badge.active { background: color-mix(in srgb, #0c8f5b 15%, transparent); color: #0c8f5b; }
    
    .count-badge { display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 24px; border-radius: 50%; background: var(--primary); color: var(--on-primary); font-size: 0.75rem; font-weight: 600; }
    
    .detail-row td { padding: 0; border-bottom: 2px solid var(--primary); }
    .detail-container { padding: 24px; background: var(--surface-container-lowest); }
    .detail-container h4 { margin: 0 0 16px; color: var(--on-surface); font-size: 1rem; }
    
    .detail-table { background: var(--surface-container); border: 1px solid var(--outline-variant); border-radius: 8px; }
    .detail-table th { background: var(--surface-container-high); padding: 12px 16px; }
    .detail-table td { padding: 12px 16px; }
    
    .id-cell { font-family: monospace; color: var(--on-surface-variant); }
    
    .proc-status { display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: 0.75rem; font-weight: 500; border: 1px solid var(--outline-variant); }
    .proc-status.active { border-color: var(--primary); color: var(--primary); }
    
    .date-badge { display: inline-block; padding: 4px 8px; border-radius: 4px; background: var(--surface-container-high); font-size: 0.875rem; }
    .date-badge.overdue { background: color-mix(in srgb, var(--error) 15%, transparent); color: var(--error); font-weight: 500; }
    
    .empty-state { color: var(--on-surface-variant); font-style: italic; font-size: 0.875rem; }
  `]
})
export class Customer360ViewComponent implements OnInit {
  private customerService = inject(CustomerService);

  customers = signal<Customer[]>([]);
  loading = signal<boolean>(true);
  expandedCustomerId = signal<string | null>(null);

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
            clientId: '1',
            clientName: 'Empresa XYZ',
            clientEmail: 'contacto@empresa.xyz',
            isActive: true,
            activeProcesses: [
              { processId: 'p123456789', policyName: 'Licencia Comercial', status: 'ACTIVE', expectedEndDate: new Date(Date.now() + 86400000).toISOString() },
              { processId: 'p987654321', policyName: 'Renovación Anual', status: 'DELAYED', expectedEndDate: new Date(Date.now() - 86400000).toISOString() }
            ],
            completedProcesses: []
          },
          {
            clientId: '2',
            clientName: 'Juan Pérez',
            clientEmail: 'juan@example.com',
            isActive: true,
            activeProcesses: [],
            completedProcesses: []
          }
        ]);
        this.loading.set(false);
      }
    });
  }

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
