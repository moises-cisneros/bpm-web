import { Injectable, inject } from '@angular/core';
import { catchError, of } from 'rxjs';
import { ApiService } from './api.service';

@Injectable({ providedIn: 'root' })
export class TasksService {
  private readonly api = inject(ApiService);

  warmupAvailableTasks() {
    return this.api.get<unknown[]>('/api/v1/tasks/available').pipe(
      catchError(() => of([])),
    );
  }
}
