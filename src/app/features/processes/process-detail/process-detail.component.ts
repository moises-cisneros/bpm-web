import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { TaskService } from '../services/task.service';
import { AnalyticsService } from '../../analytics/services/analytics.service';
import { DynamicFormComponent } from '../../../shared/components/dynamic-form/dynamic-form.component';
import type { DynamicFormSchema } from '../../../shared/models/form-schema.model';

@Component({
  standalone: true,
  selector: 'app-task-detail',
  imports: [CommonModule, RouterLink, DynamicFormComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page">
      <header>
        <a routerLink="/funcionario">← Volver</a>
        <div class="header-content">
          <h1>{{ task()?.actionDescription ?? 'Detalle de tarea' }}</h1>
          <button type="button" class="btn-unclaim" (click)="unclaimTask()">Devolver a la bandeja</button>
        </div>
      </header>

      @if (formSchema()) {
        <app-dynamic-form
          [schema]="formSchema()"
          [initialValues]="prefilledValues()"
          submitLabel="Completar tarea"
          (formSubmit)="completeTask($event)"
        ></app-dynamic-form>
      }

      <section class="voice-panel">
        <h2>Llenado por voz</h2>
        <button type="button" [disabled]="recording()" (click)="toggleRecording()">
          {{ recording() ? 'Detener grabación' : 'Grabar audio' }}
        </button>
        @if (voiceError()) {
          <p class="error">{{ voiceError() }}</p>
        }
      </section>
    </section>
  `,
  styles: [`
    .page { padding: 16px; max-width: 720px; font-family: Inter, sans-serif; }
    header { margin-bottom: 16px; }
    .voice-panel { margin-top: 20px; padding: 12px; border-radius: 10px; background: var(--surface-container-low); }
    button { border: none; border-radius: 8px; padding: 10px 14px; background: var(--primary); color: var(--surface-container-lowest); cursor: pointer; }
    .btn-unclaim { background: var(--surface-container-high); color: var(--on-surface); font-weight: 600; margin-left: auto; }
    .header-content { display: flex; align-items: center; justify-content: space-between; }
    .error { color: var(--error); }
  `],
})
export class ProcessDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly tasks = inject(TaskService);
  private readonly analytics = inject(AnalyticsService);
  private readonly destroyRef = inject(DestroyRef);

  readonly task = signal<{ actionDescription: string; policyName: string } | null>(null);
  readonly formSchema = signal<DynamicFormSchema | null>(null);
  readonly prefilledValues = signal<Record<string, string>>({});
  readonly recording = signal(false);
  readonly voiceError = signal<string | null>(null);

  private mediaRecorder: MediaRecorder | null = null;
  private audioChunks: Blob[] = [];
  private taskId = '';

  ngOnInit(): void {
    this.taskId = this.route.snapshot.paramMap.get('id') ?? '';
    this.tasks.getTask(this.taskId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((detail) => {
        this.task.set(detail);
        this.formSchema.set({
          fields: [
            { fieldName: 'observaciones', label: 'Observaciones', fieldType: 'TEXT', required: true },
            { fieldName: 'fecha', label: 'Fecha', fieldType: 'DATE', required: false },
            { fieldName: 'monto', label: 'Monto', fieldType: 'NUMBER', required: false },
          ],
        });
      });
  }

  async completeTask(formData: Record<string, string>): Promise<void> {
    await firstValueFrom(this.tasks.completeTask(this.taskId, { formData }));
    await this.router.navigate(['/funcionario']);
  }

  async unclaimTask(): Promise<void> {
    if (!window.confirm('¿Estás seguro de devolver esta tarea a la bandeja? Ya no estará asignada a ti.')) return;
    try {
      await firstValueFrom(this.tasks.unclaimTask(this.taskId));
      await this.router.navigate(['/funcionario']);
    } catch (e) {
      alert('Error al devolver la tarea a la bandeja.');
    }
  }

  async toggleRecording(): Promise<void> {
    if (this.recording()) {
      this.mediaRecorder?.stop();
      this.recording.set(false);
      return;
    }

    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    this.audioChunks = [];
    this.mediaRecorder = new MediaRecorder(stream);
    this.mediaRecorder.ondataavailable = (evt) => {
      if (evt.data.size > 0) this.audioChunks.push(evt.data);
    };
    this.mediaRecorder.onstop = () => {
      stream.getTracks().forEach((track) => track.stop());
      void this.sendVoiceFill();
    };
    this.mediaRecorder.start();
    this.recording.set(true);
  }

  private async sendVoiceFill(): Promise<void> {
    const blob = new Blob(this.audioChunks, { type: 'audio/webm' });
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = String(reader.result ?? '').split(',')[1] ?? '';
      try {
        const filled = await firstValueFrom(
          this.analytics.voiceFormFill(base64, this.formSchema()),
        );
        this.prefilledValues.set(filled);
      } catch {
        this.voiceError.set('No fue posible pre-llenar el formulario por voz.');
      }
    };
    reader.readAsDataURL(blob);
  }
}
