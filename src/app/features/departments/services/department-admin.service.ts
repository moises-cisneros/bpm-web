import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import { ApiService } from '../../../core/api/api.service';
import type { Department } from '../../../features/departments/models/department.model';
import { normalizeDepartments } from '../../../features/departments/models/department.model';
import { map } from 'rxjs/operators';

export interface DepartmentUpsertRequest {
  name: string;
  description?: string | null;
  color_code?: string | null;
  funcionarioIds?: string[];
}

export interface FuncionarioOption {
  id: string;
  fullName: string;
  email: string;
}

@Injectable({ providedIn: 'root' })
export class DepartmentAdminService {
  private readonly api = inject(ApiService);

  getDepartments(): Observable<Department[]> {
    return this.api.get<unknown>('/departments').pipe(
      map((payload) => normalizeDepartments(payload)),
    );
  }

  getFuncionarios(): Observable<FuncionarioOption[]> {
    return this.api.get<FuncionarioOption[]>('/users/funcionarios');
  }

  createDepartment(payload: DepartmentUpsertRequest): Observable<Department> {
    return this.api.post<Department>('/departments', payload);
  }

  updateDepartment(id: string, payload: DepartmentUpsertRequest): Observable<Department> {
    return this.api.put<Department>(`/departments/${id}`, payload);
  }

  deleteDepartment(id: string): Observable<void> {
    return this.api.delete<void>(`/departments/${id}`);
  }

  getDepartment(id: string): Observable<Department & { funcionarioIds?: string[] }> {
    return this.api.get<Department & { funcionarioIds?: string[] }>(`/departments/${id}`);
  }
}
