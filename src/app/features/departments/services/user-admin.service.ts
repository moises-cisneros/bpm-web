import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface AdminUserRecord {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  department: { deptId: string; name: string } | null;
  role: string;
  isActive: boolean;
  pendingTasksCount: number;
}

export interface CreateUserRequest {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  password: string;
  role: string;
  isActive: boolean;
  departmentId?: string | null;
}

export interface UpdateUserRequest {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  password?: string;
  role: string;
  isActive: boolean;
  departmentId?: string | null;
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
