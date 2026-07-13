import { Injectable } from '@angular/core';
import { map, delay } from 'rxjs/operators';
import { Observable, of } from 'rxjs';
import type { Department } from '../../../features/departments/models/department.model';
import { normalizeDepartments } from '../../../features/departments/models/department.model';

@Injectable({ providedIn: 'root' })
export class DepartmentsService {
  getDepartments(): Observable<Department[]> {
    const mockPayload = [
      { id: '1', name: 'Recursos Humanos', description: 'RRHH', color_code: '#ff0000' },
      { id: '2', name: 'Ventas', description: 'Ventas', color_code: '#00ff00' },
      { id: '3', name: 'Sistemas', description: 'IT', color_code: '#0000ff' },
      { id: '4', name: 'Contabilidad', description: 'Finanzas', color_code: '#ffff00' },
    ];
    
    return of(mockPayload).pipe(
      delay(500), // simulate network delay
      map((payload) => normalizeDepartments(payload))
    );
  }
}
