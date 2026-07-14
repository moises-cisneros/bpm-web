import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import type { DynamicFormField, DynamicFormSchema } from '../../models/form-schema.model';
import { FileUploadComponent } from '../file-upload/file-upload.component';

@Component({
  standalone: true,
  selector: 'app-dynamic-form',
  imports: [CommonModule, ReactiveFormsModule, FileUploadComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="dynamic-form" [formGroup]="form" (ngSubmit)="submit()">
      @for (field of schema?.fields ?? []; track field.fieldName) {
        <label class="field">
          <span>{{ field.label }}@if (field.required) { * }</span>

          @switch (field.fieldType) {
            @case ('TEXT') {
              <input type="text" [formControlName]="field.fieldName" [placeholder]="field.placeholder ?? ''" />
            }
            @case ('NUMBER') {
              <input type="number" [formControlName]="field.fieldName" />
            }
            @case ('DATE') {
              <input type="date" [formControlName]="field.fieldName" />
            }
            @case ('BOOLEAN') {
              <input type="checkbox" [formControlName]="field.fieldName" />
            }
            @case ('SELECT') {
              <select [formControlName]="field.fieldName">
                <option value="">Seleccionar…</option>
                @for (opt of field.options ?? []; track opt) {
                  <option [value]="opt">{{ opt }}</option>
                }
              </select>
            }
            @case ('DROPDOWN') {
              <select [formControlName]="field.fieldName">
                <option value="">Seleccionar…</option>
                @for (opt of field.options ?? []; track opt) {
                  <option [value]="opt">{{ opt }}</option>
                }
              </select>
            }
            @case ('CHECKBOX') {
              <div class="checkbox-wrapper">
                <input type="checkbox" [formControlName]="field.fieldName" />
                <span>{{ field.placeholder ?? 'Seleccionar' }}</span>
              </div>
            }
            @case ('TEXTAREA') {
              <textarea [formControlName]="field.fieldName" [placeholder]="field.placeholder ?? ''" rows="4"></textarea>
            }
            @case ('TAGS') {
              <div class="tags-wrapper">
                <select [formControlName]="field.fieldName" multiple>
                  @for (opt of field.options ?? []; track opt) {
                    <option [value]="opt">{{ opt }}</option>
                  }
                </select>
                <small>Mantén presionado Ctrl/Cmd para selección múltiple</small>
              </div>
            }
            @case ('DATAGRID') {
              <div class="datagrid-placeholder">
                [Tabla de datos: {{ field.label }}]
              </div>
            }
            @case ('BUTTON') {
              <button type="button" class="action-btn">{{ field.label }}</button>
            }
            @case ('FILE') {
              <app-file-upload
                accept="*/*"
                [label]="'Subir archivo ' + field.label"
                (uploaded)="onFileUploaded(field.fieldName, $event.downloadUrl)"
              ></app-file-upload>
              @if (form.get(field.fieldName)?.value) {
                <div class="file-preview">Archivo adjunto listo.</div>
              }
            }
            @case ('IMAGE') {
              <app-file-upload
                accept="image/*"
                label="Subir imagen"
                (uploaded)="onFileUploaded(field.fieldName, $event.downloadUrl)"
              ></app-file-upload>
              @if (form.get(field.fieldName)?.value) {
                <img class="preview" [src]="form.get(field.fieldName)?.value" alt="Vista previa" />
              }
            }
            @case ('SIGNATURE') {
              <canvas
                #sigCanvas
                class="signature-canvas"
                width="320"
                height="120"
                (pointerdown)="startSignature($event, field.fieldName, sigCanvas)"
                (pointermove)="drawSignature($event, field.fieldName, sigCanvas)"
                (pointerup)="endSignature()"
                (pointerleave)="endSignature()"
              ></canvas>
              <button type="button" class="ghost-btn" (click)="clearSignature(field.fieldName, sigCanvas)">Limpiar firma</button>
            }
          }
        </label>
      }

      @if (showSubmit) {
        <button type="submit" class="submit-btn" [disabled]="form.invalid || submitting()">
          {{ submitting() ? 'Enviando…' : submitLabel }}
        </button>
      }
    </form>
  `,
  styles: [`
    .dynamic-form { display: flex; flex-direction: column; gap: 12px; }
    .field { display: flex; flex-direction: column; gap: 6px; font-family: Inter, sans-serif; }
    .field span { color: var(--on-surface-variant); font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.03em; }
    .field input:not([type="checkbox"]), .field select, .field textarea {
      border: none; border-radius: 8px; padding: 10px 12px;
      background: var(--surface-container-high); color: var(--on-surface);
      font-family: Inter, sans-serif;
    }
    .field textarea { resize: vertical; }
    .checkbox-wrapper { display: flex; align-items: center; gap: 8px; }
    .checkbox-wrapper span { text-transform: none; font-size: 0.9rem; }
    .tags-wrapper { display: flex; flex-direction: column; gap: 4px; }
    .tags-wrapper select { height: 100px; }
    .datagrid-placeholder { border: 1px dashed var(--outline); padding: 20px; text-align: center; border-radius: 8px; color: var(--on-surface-variant); }
    .action-btn { background: var(--surface-container-highest); color: var(--on-surface); border: none; border-radius: 8px; padding: 10px 14px; cursor: pointer; align-self: flex-start; }
    .preview { max-width: 200px; border-radius: 8px; margin-top: 6px; }
    .signature-canvas {
      border: 1px solid var(--outline-variant); border-radius: 8px;
      background: var(--surface-container-lowest); touch-action: none;
    }
    .ghost-btn, .submit-btn {
      border: none; border-radius: 8px; padding: 10px 14px; cursor: pointer;
      font-family: Inter, sans-serif;
    }
    .ghost-btn { background: var(--surface-container-high); color: var(--on-surface); align-self: flex-start; }
    .submit-btn { background: var(--primary); color: var(--surface-container-lowest); align-self: flex-end; }
    .submit-btn:disabled { opacity: 0.6; cursor: not-allowed; }
  `],
})
export class DynamicFormComponent implements OnChanges {
  private readonly fb = new FormBuilder();

  @Input() schema: DynamicFormSchema | null = null;
  @Input() initialValues: Record<string, string> = {};
  @Input() showSubmit = true;
  @Input() submitLabel = 'Enviar';

  @Output() readonly formSubmit = new EventEmitter<Record<string, string>>();
  @Output() readonly valueChange = new EventEmitter<Record<string, string>>();

  readonly submitting = signal(false);
  form: FormGroup = this.fb.group({});

  private drawing = false;
  private activeField: string | null = null;
  private activeCanvas: HTMLCanvasElement | null = null;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['schema'] || changes['initialValues']) {
      this.buildForm();
    }
  }

  patchValues(values: Record<string, string>): void {
    this.form.patchValue(values);
    this.valueChange.emit(this.collectValues());
  }

  submit(): void {
    if (this.form.invalid) {
      return;
    }
    this.submitting.set(true);
    this.formSubmit.emit(this.collectValues());
    this.submitting.set(false);
  }

  private buildForm(): void {
    const group: Record<string, unknown[]> = {};
    for (const field of this.schema?.fields ?? []) {
      const initial = this.initialValues[field.fieldName] ?? (field.fieldType === 'BOOLEAN' ? false : '');
      const validators = field.required ? [Validators.required] : [];
      group[field.fieldName] = [initial, validators];
    }
    this.form = this.fb.group(group);
    this.form.valueChanges.subscribe(() => this.valueChange.emit(this.collectValues()));
  }

  private collectValues(): Record<string, string> {
    const raw = this.form.getRawValue() as Record<string, unknown>;
    const result: Record<string, string> = {};
    for (const [key, value] of Object.entries(raw)) {
      result[key] = typeof value === 'boolean' ? String(value) : String(value ?? '');
    }
    return result;
  }

  onFileUploaded(fieldName: string, url: string): void {
    this.form.patchValue({ [fieldName]: url });
  }

  startSignature(event: PointerEvent, fieldName: string, canvas: HTMLCanvasElement): void {
    this.drawing = true;
    this.activeField = fieldName;
    this.activeCanvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.strokeStyle = 'var(--on-surface)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(event.offsetX, event.offsetY);
  }

  drawSignature(event: PointerEvent, fieldName: string, canvas: HTMLCanvasElement): void {
    if (!this.drawing || this.activeField !== fieldName) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.lineTo(event.offsetX, event.offsetY);
    ctx.stroke();
  }

  endSignature(): void {
    if (!this.drawing || !this.activeField || !this.activeCanvas) {
      this.drawing = false;
      return;
    }
    this.form.patchValue({ [this.activeField]: this.activeCanvas.toDataURL('image/png') });
    this.drawing = false;
    this.activeField = null;
    this.activeCanvas = null;
  }

  clearSignature(fieldName: string, canvas: HTMLCanvasElement): void {
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    this.form.patchValue({ [fieldName]: '' });
  }
}
