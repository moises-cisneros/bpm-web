import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import { ApiService } from '../../../core/api/api.service';
import type { Department } from '../../../shared/models/department.models';
import { normalizeDepartments } from '../../../shared/models/department.models';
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
    return this.api.get<unknown>('/api/v1/departments').pipe(
      map((payload) => normalizeDepartments(payload)),
    );
  }

  getFuncionarios(): Observable<FuncionarioOption[]> {
    return this.api.get<FuncionarioOption[]>('/api/v1/users/funcionarios');
  }

  createDepartment(payload: DepartmentUpsertRequest): Observable<Department> {
    return this.api.post<Department>('/api/v1/departments', payload);
  }

  updateDepartment(id: string, payload: DepartmentUpsertRequest): Observable<Department> {
    return this.api.put<Department>(`/api/v1/departments/${id}`, payload);
  }

  deleteDepartment(id: string): Observable<void> {
    return this.api.delete<void>(`/api/v1/departments/${id}`);
  }

  getDepartment(id: string): Observable<Department & { funcionarioIds?: string[] }> {
    return this.api.get<Department & { funcionarioIds?: string[] }>(`/api/v1/departments/${id}`);
  }
}
