import { Injectable, inject } from '@angular/core';
import { catchError, of } from 'rxjs';
import { ApiService } from '../../../core/api/api.service';

/** @deprecated Use TaskService from features/funcionario-dashboard/services/task.service */
@Injectable({ providedIn: 'root' })
export class ProcessService {
  private readonly api = inject(ApiService);

  warmupAvailableTasks() {
    return this.api.get<unknown[]>('/tasks/available').pipe(
      catchError(() => of([])),
    );
  }
}
