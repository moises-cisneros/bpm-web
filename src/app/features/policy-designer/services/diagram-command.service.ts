import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import { ApiService } from '../../../core/api/api.service';
import type {
  AiDiagramCommandRequest,
  AiDiagramCommandResponse,
} from '../models/diagram-command.model';

@Injectable({ providedIn: 'root' })
export class DiagramCommandService {
  private readonly api = inject(ApiService);

  requestCommands(payload: AiDiagramCommandRequest): Observable<AiDiagramCommandResponse> {
    return this.api.post<AiDiagramCommandResponse>('/ai/diagram/execute-command', payload);
  }
}
