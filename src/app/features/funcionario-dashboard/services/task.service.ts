import { Injectable, inject } from '@angular/core';
import { map, tap, type Observable } from 'rxjs';
import { ApiService } from '../../../core/api/api.service';
import { StompService } from '../../../core/stomp/stomp.service';
import { AuthService } from '../../../core/auth/auth.service';
import { ConfirmationDialogService } from '../../../shared/components/confirmation-dialog/confirmation-dialog.service';
import type { TaskSummaryResponse, CompleteTaskRequest, CompleteTaskResponse } from '../../../shared/models/task.models';

export interface TaskNotification {
  taskId: string;
  taskName: string;
  policyName: string;
  status: string;
}

@Injectable({ providedIn: 'root' })
export class TaskService {
  private readonly api = inject(ApiService);
  private readonly stomp = inject(StompService);
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(ConfirmationDialogService);

  getMyTasks(status?: string): Observable<TaskSummaryResponse[]> {
    const path = status
      ? `/api/v1/tasks?status=${encodeURIComponent(status)}`
      : '/api/v1/tasks';
    return this.api.get<TaskSummaryResponse[]>(path);
  }

  getTask(taskId: string): Observable<TaskSummaryResponse> {
    return this.api.get<TaskSummaryResponse>(`/api/v1/tasks/${taskId}`);
  }

  completeTask(taskId: string, payload: CompleteTaskRequest): Observable<CompleteTaskResponse> {
    return this.api.post<CompleteTaskResponse>(`/api/v1/tasks/${taskId}/complete`, payload);
  }

  listenForNewTasks(): Observable<TaskNotification> {
    const userId = this.auth.getCurrentUserId();
    return this.stomp.watch(`/topic/tasks/${userId}`).pipe(
      map((message) => JSON.parse(message.body) as TaskNotification),
      tap((notification) => {
        this.dialog.showToast(
          `Nueva tarea: ${notification.taskName ?? notification.taskId}`,
          'info',
        );
      }),
    );
  }

  warmupAvailableTasks(): Observable<unknown[]> {
    return this.api.get<unknown[]>('/api/v1/tasks/available');
  }
}
