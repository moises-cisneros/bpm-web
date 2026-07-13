import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface AdminUserRecord {
  id: string;
  nombre: string;
  apellido: string;
  correo: string;
  telefono: string;
  departamento: { id: string; nombre: string } | null;
  rol: string;
  estado: string; // 'ACTIVO' o 'INACTIVO'
  pendingTasksCount: number;
}

export interface CreateUserRequest {
  nombre: string;
  apellido: string;
  correo: string;
  telefono: string;
  contrasena: string;
  rol: string;
  estado: string;
}

export interface UpdateUserRequest {
  nombre: string;
  apellido: string;
  correo: string;
  telefono: string;
  contrasena?: string; // Optional on update
  rol: string;
  estado: string;
  departamentoId?: string | null;
}

export interface ReassignTasksRequest {
  fromUserId: string;
  toUserId: string;
  departmentId: string;
}

@Injectable({ providedIn: 'root' })
export class UserAdminService {
  private readonly http = inject(HttpClient);

  getUsers(): Observable<AdminUserRecord[]> {
    return this.http.get<AdminUserRecord[]>('/api/v1/users');
  }

  createUser(payload: CreateUserRequest): Observable<AdminUserRecord> {
    return this.http.post<AdminUserRecord>('/api/v1/users', payload);
  }

  deactivateUser(id: string, reason: string): Observable<void> {
    return this.http.patch<void>(`/api/v1/users/${id}/deactivate`, { reason });
  }

  updateUser(id: string, payload: UpdateUserRequest): Observable<void> {
    return this.http.put<void>(`/api/v1/users/${id}`, payload);
  }

  reactivateUser(id: string): Observable<void> {
    return this.http.patch<void>(`/api/v1/users/${id}/reactivate`, {});
  }

  reassignTasks(payload: ReassignTasksRequest): Observable<void> {
    return this.http.post<void>('/api/v1/tasks/reassign', payload);
  }
}
