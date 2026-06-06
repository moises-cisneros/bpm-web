import { Component, ChangeDetectionStrategy, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  standalone: true,
  selector: 'app-login',
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="login-root">
      <section class="card">
        <h1>Iniciar sesión</h1>
        <form (submit)="onSubmit($event)">
          <label class="field">
            <span class="label">Correo</span>
            <input type="email" [value]="email()" (input)="email.set($any($event.target).value)" />
          </label>

          <label class="field">
            <span class="label">Contraseña</span>
            <input type="password" [value]="password()" (input)="password.set($any($event.target).value)" />
          </label>

          <div class="actions">
            <button type="submit" class="btn-primary" [disabled]="loading()">Entrar</button>
          </div>
          <p class="error" *ngIf="error()">{{ error() }}</p>
        </form>
      </section>
    </main>
  `,
  styles: [
    `
      .login-root { min-height: 100vh; display:flex; align-items:center; justify-content:center; background:var(--surface); font-family:Inter, sans-serif; }
      .card { width:360px; padding:24px; background:var(--surface-container-lowest); box-shadow: 0 8px 32px color-mix(in srgb, var(--on-surface) 8%, transparent); border-radius:12px; }
      h1 { margin:0 0 16px 0; font-size:20px; }
      .field { display:block; margin-bottom:12px; }
      .label { display:block; font-size:12px; color:var(--on-surface-variant); margin-bottom:6px; }
      input { width:100%; padding:10px 12px; background:var(--surface-container-high); border-radius:8px; outline: none; }
      .actions { display:flex; justify-content:flex-end; margin-top:8px; }
      .btn-primary { background: linear-gradient(135deg,var(--primary),var(--primary-container)); color:white; padding:10px 14px; border-radius:8px; border:none; }
      .error { color: var(--error); margin-top:10px; }
    `,
  ],
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly email = signal('');
  readonly password = signal('');
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  async onSubmit(evt: Event) {
    evt.preventDefault();
    if (!this.email().trim() || !this.password().trim()) {
      this.error.set('Debes ingresar correo y contraseña.');
      return;
    }

    this.error.set(null);
    this.loading.set(true);
    try {
      const response = await firstValueFrom(this.auth.login({ email: this.email(), password: this.password() }));
      if (!response?.token) {
        this.auth.clear();
        this.error.set('El backend no devolvio un token valido.');
        return;
      }

      if (this.auth.hasRole('ROLE_ADMIN')) {
        await this.router.navigate(['/dashboard']);
      } else if (this.auth.hasRole('ROLE_FUNCIONARIO')) {
        await this.router.navigate(['/funcionario']);
      } else {
        this.auth.clear();
        this.error.set('Tu usuario no tiene permisos para ingresar al sistema.');
        return;
      }
    } catch (error) {
      this.auth.clear();
        if (error instanceof HttpErrorResponse) {
          const detail = (error.error && typeof error.error === 'object' && 'detail' in error.error)
            ? String((error.error as { detail?: unknown }).detail ?? '')
            : '';
          this.error.set(`HTTP ${error.status}: ${detail || error.message}`);
        } else {
          this.error.set(String(error) || 'No fue posible iniciar sesion.');
        }
    } finally {
      this.loading.set(false);
    }
  }
}
