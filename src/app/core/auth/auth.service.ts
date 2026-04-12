import { Injectable, inject, signal, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { tap } from 'rxjs/operators';
import type { Observable } from 'rxjs';
import type { LoginRequest, LoginResponse } from '../../shared/models/auth.models';
import { ApiService } from '../api/api.service';

export interface AuthUser {
  email: string;
  role: string;
  fullName: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiService);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  // Token persistido en localStorage y expuesto como Signal
  readonly token = signal<string | null>(this.isBrowser ? localStorage.getItem('auth_token') : null);
  readonly currentUser = signal<AuthUser | null>(this.readStoredUser());
  readonly currentRole = signal<string | null>(this.currentUser()?.role ?? this.decodeRoleFromToken());

  login(credentials: LoginRequest): Observable<LoginResponse> {
    return this.api.post<LoginResponse>('/api/v1/auth/login', credentials).pipe(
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
    this.currentRole.set(this.decodeRoleFromToken() ?? this.currentRole());
  }

  clear() {
    if (this.isBrowser) {
      localStorage.removeItem('auth_token');
      localStorage.removeItem('auth_user');
    }
    this.token.set(null);
    this.currentUser.set(null);
    this.currentRole.set(null);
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

    const normalizedExpectedRole = this.normalizeRole(expectedRole) ?? expectedRole;
    const roleCandidates = [this.currentUser()?.role, this.currentRole(), ...this.extractRolesFromToken()];

    return roleCandidates.some((candidate) => {
      if (typeof candidate !== 'string') return false;
      const normalizedCandidate = this.normalizeRole(candidate) ?? candidate;
      return normalizedCandidate === normalizedExpectedRole;
    });
  }

  logout(): void {
    this.clear();
  }

  private setUser(user: AuthUser): void {
    const normalizedRole = this.normalizeRole(user.role) ?? user.role;

    if (this.isBrowser) {
      localStorage.setItem('auth_user', JSON.stringify({ ...user, role: normalizedRole }));
    }
    this.currentUser.set({ ...user, role: normalizedRole });
    this.currentRole.set(normalizedRole);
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

  private decodeRoleFromToken(): string | null {
    return this.extractRolesFromToken()[0] ?? null;
  }

  private extractRolesFromToken(): string[] {
    const payload = this.decodeJwtPayload(this.getToken() ?? '');
    if (!payload) return [];

    const roles: string[] = [];
    const pushRole = (value: unknown) => {
      if (typeof value !== 'string') return;
      const normalized = this.normalizeRole(value);
      if (normalized) {
        roles.push(normalized);
      }
    };

    pushRole(payload['role']);

    const rolesClaim = payload['roles'];
    if (Array.isArray(rolesClaim)) {
      rolesClaim.forEach(pushRole);
    }

    const authoritiesClaim = payload['authorities'];
    if (Array.isArray(authoritiesClaim)) {
      authoritiesClaim.forEach(pushRole);
    }

    return Array.from(new Set(roles));
  }

  private normalizeRole(role: string): string | null {
    const trimmed = role.trim();
    if (!trimmed) return null;

    const upper = trimmed.toUpperCase();
    if (upper === 'ROLE_ADMIN' || upper === 'ADMIN') return 'ROLE_ADMIN';
    if (upper === 'ROLE_FUNCIONARIO' || upper === 'FUNCIONARIO') return 'ROLE_FUNCIONARIO';
    if (upper.startsWith('ROLE_')) return upper;

    return `ROLE_${upper}`;
  }
}
