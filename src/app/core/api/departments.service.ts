import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs/operators';
import type { Observable } from 'rxjs';
import { ApiService } from './api.service';
import type { Department } from '../../shared/models/department.models';
import { normalizeDepartments } from '../../shared/models/department.models';

@Injectable({ providedIn: 'root' })
export class DepartmentsService {
  private readonly api = inject(ApiService);

  getDepartments(): Observable<Department[]> {
    return this.api.get<unknown>('/api/v1/departments').pipe(
      map((payload) => normalizeDepartments(payload)),
    );
  }
}
