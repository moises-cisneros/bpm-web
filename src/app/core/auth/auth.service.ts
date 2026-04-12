import { Injectable, inject, signal, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { tap } from 'rxjs/operators';
import type { Observable } from 'rxjs';
import type { LoginRequest, LoginResponse } from '../../shared/models/auth.models';

export interface AuthUser {
  email: string;
  role: string;
  fullName: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  // Token persistido en localStorage y expuesto como Signal
  readonly token = signal<string | null>(this.isBrowser ? localStorage.getItem('auth_token') : null);
  readonly currentUser = signal<AuthUser | null>(this.readStoredUser());

  login(credentials: LoginRequest): Observable<LoginResponse> {
    return this.http.post<LoginResponse>('/api/v1/auth/login', credentials).pipe(
      tap((res) => {
        this.setToken(res.token);
        this.setUser({ email: res.email, role: res.role, fullName: res.fullName });
      }),
    );
  }

  setToken(token: string) {
    if (this.isBrowser) {
      localStorage.setItem('auth_token', token);
    }
    this.token.set(token);
  }

  clear() {
    if (this.isBrowser) {
      localStorage.removeItem('auth_token');
      localStorage.removeItem('auth_user');
    }
    this.token.set(null);
    this.currentUser.set(null);
  }

  getToken(): string | null {
    return this.token();
  }

  isAuthenticated(): boolean {
    const token = this.getToken();
    if (!token) return false;

    const payload = this.decodeJwtPayload(token);
    if (!payload) {
      this.clear();
      return false;
    }

    const exp = payload['exp'];
    if (typeof exp === 'number') {
      const nowSeconds = Math.floor(Date.now() / 1000);
      if (exp <= nowSeconds) {
        this.clear();
        return false;
      }
    }

    return true;
  }

  hasRole(expectedRole: string): boolean {
    if (!this.isAuthenticated()) return false;

    const userRole = this.currentUser()?.role;
    if (userRole) {
      return userRole === expectedRole;
    }

    const payload = this.decodeJwtPayload(this.getToken() ?? '');
    const tokenRole = payload?.['role'];
    return typeof tokenRole === 'string' && tokenRole === expectedRole;
  }

  logout(): void {
    this.clear();
  }

  private setUser(user: AuthUser): void {
    if (this.isBrowser) {
      localStorage.setItem('auth_user', JSON.stringify(user));
    }
    this.currentUser.set(user);
  }

  private readStoredUser(): AuthUser | null {
    if (!this.isBrowser) return null;

    const raw = localStorage.getItem('auth_user');
    if (!raw) return null;

    try {
      const parsed = JSON.parse(raw) as Partial<AuthUser>;
      if (!parsed.email || !parsed.role || !parsed.fullName) {
        return null;
      }
      return {
        email: parsed.email,
        role: parsed.role,
        fullName: parsed.fullName,
      };
    } catch {
      return null;
    }
  }

  private decodeJwtPayload(token: string): Record<string, unknown> | null {
    const parts = token.split('.');
    if (parts.length < 2 || !this.isBrowser) return null;

    try {
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const normalized = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
      return JSON.parse(atob(normalized)) as Record<string, unknown>;
    } catch {
      return null;
    }
  }
}
