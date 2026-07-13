import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DocumentsService } from '../../document-repository/services/documents.service';
import type { DocumentAuditEntry } from '../../../features/document-repository/models/document.model';

@Component({
  standalone: true,
  selector: 'app-audit-log',
  imports: [CommonModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page">
      <h1>Auditoría documental</h1>

      <form class="filters" (ngSubmit)="load()">
        <input [(ngModel)]="processInstanceId" name="processInstanceId" placeholder="ID trámite" />
        <input [(ngModel)]="userId" name="userId" placeholder="Usuario" />
        <select [(ngModel)]="action" name="action">
          <option value="">Todas las acciones</option>
          <option value="UPLOAD">Upload</option>
          <option value="DOWNLOAD">Download</option>
          <option value="DELETE">Delete</option>
          <option value="VIEW">View</option>
        </select>
        <input [(ngModel)]="fromDate" name="fromDate" type="date" />
        <input [(ngModel)]="toDate" name="toDate" type="date" />
        <button type="submit">Filtrar</button>
      </form>

      <table>
        <thead>
          <tr>
            <th>Fecha</th>
            <th>Usuario</th>
            <th>Acción</th>
            <th>Documento</th>
            <th>Trámite</th>
          </tr>
        </thead>
        <tbody>
          @for (entry of entries(); track entry.id) {
            <tr>
              <td>{{ entry.timestamp }}</td>
              <td>{{ entry.userName }}</td>
              <td>{{ entry.action }}</td>
              <td>{{ entry.documentName }}</td>
              <td>{{ entry.processInstanceId }}</td>
            </tr>
          }
        </tbody>
      </table>
    </section>
  `,
  styles: [`
    .page { padding: 16px; font-family: Inter, sans-serif; }
    .filters { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 8px; margin-bottom: 16px; }
    .filters input, .filters select, .filters button {
      border: none; border-radius: 8px; padding: 8px 10px; background: var(--surface-container-high); color: var(--on-surface);
    }
    .filters button { background: var(--primary); color: var(--surface-container-lowest); cursor: pointer; }
    table { width: 100%; border-collapse: collapse; background: var(--surface-container-lowest); border-radius: 12px; overflow: hidden; }
    th, td { padding: 10px; border-bottom: 1px solid var(--outline-variant); text-align: left; }
  `],
})
export class AuditLogComponent implements OnInit {
  private readonly docs = inject(DocumentsService);
  private readonly destroyRef = inject(DestroyRef);

  processInstanceId = '';
  userId = '';
  action = '';
  fromDate = '';
  toDate = '';

  readonly entries = signal<DocumentAuditEntry[]>([]);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.docs.getAuditLog({
      processInstanceId: this.processInstanceId || undefined,
      userId: this.userId || undefined,
      action: this.action || undefined,
      fromDate: this.fromDate || undefined,
      toDate: this.toDate || undefined,
    }).pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((items) => this.entries.set(items));
  }
}
