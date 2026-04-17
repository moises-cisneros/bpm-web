import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import type { Department } from '../../shared/models/department.models';
import type { PaletteDragPayload, UmlElementType } from '../../shared/models/designer.models';

@Component({
  standalone: true,
  selector: 'app-palette-sidebar',
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <aside class="sidebar" aria-label="Paleta de elementos">
      <section class="panel">
        <h2>Departamentos</h2>
        <p class="caption">Arrastra para crear calles verticales.</p>

        <p class="status" *ngIf="loading()">Cargando departamentos...</p>
        <p class="status error" *ngIf="!loading() && error()">{{ error() }}</p>

        <div class="list" *ngIf="!loading()">
          <button
            type="button"
            class="item"
            draggable="true"
            *ngFor="let department of departments(); trackBy: trackByDepartment"
            (dragstart)="onDragDepartment($event, department.name)"
          >
            {{ department.name }}
          </button>
        </div>
      </section>

      <section class="panel">
        <h2>Elementos UML</h2>
        <p class="caption">Arrastra Inicio, Fin, Acción o Decisión al lienzo.</p>

        <div class="list">
          <button type="button" class="item" draggable="true" (dragstart)="onDragUml($event, 'START')">Inicio</button>
          <button type="button" class="item" draggable="true" (dragstart)="onDragUml($event, 'END')">Fin</button>
          <button type="button" class="item" draggable="true" (dragstart)="onDragUml($event, 'ACTION')">Acción</button>
          <button type="button" class="item" draggable="true" (dragstart)="onDragUml($event, 'DECISION')">Decisión</button>
        </div>
      </section>
    </aside>
  `,
  styles: [
    `
      :host { display: block; height: 100%; min-height: 0; min-width: 0; }
      .sidebar { height: 100%; width: 100%; background: var(--surface-container-low); padding: 14px; display: flex; flex-direction: column; gap: 12px; overflow: auto; }
      .panel { background: var(--surface-container-lowest); border-radius: 14px; padding: 14px; box-shadow: 0 4px 20px color-mix(in srgb, var(--on-surface) 8%, transparent); }
      h2 { margin: 0; font-size: 1.1rem; font-family: Manrope, sans-serif; letter-spacing: -0.02em; color: var(--on-surface); }
      .caption { margin: 6px 0 10px; color: var(--on-surface-variant); font-family: Inter, sans-serif; font-size: 0.8rem; }
      .list { display: flex; flex-direction: column; gap: 8px; }
      .item { text-align: left; background: var(--surface-container-high); color: var(--on-surface); border: none; border-radius: 10px; padding: 10px 12px; font-family: Inter, sans-serif; cursor: grab; }
      .item:active { cursor: grabbing; }
      .status { margin: 0 0 8px; color: var(--on-surface-variant); font-family: Inter, sans-serif; font-size: 0.82rem; }
      .status.error { color: var(--error); }
    `,
  ],
})
export class PaletteSidebarComponent {
  readonly departments = input<Department[]>([]);
  readonly loading = input(false);
  readonly error = input<string | null>(null);

  trackByDepartment(_: number, department: Department): string {
    return department.id;
  }

  onDragDepartment(event: DragEvent, departmentName: string): void {
    this.setPayload(event, {
      kind: 'department',
      departmentName,
    });
  }

  onDragUml(event: DragEvent, umlType: UmlElementType): void {
    this.setPayload(event, {
      kind: 'uml',
      umlType,
    });
  }

  private setPayload(event: DragEvent, payload: PaletteDragPayload): void {
    if (!event.dataTransfer) {
      return;
    }

    event.dataTransfer.setData('application/x-bpm-palette', JSON.stringify(payload));
    event.dataTransfer.effectAllowed = 'copy';
  }
}
