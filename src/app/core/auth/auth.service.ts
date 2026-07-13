import { Inject, Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { tap } from 'rxjs/operators';
import type { Observable } from 'rxjs';
import type { LoginRequest, LoginResponse } from '../../shared/models/auth.models';
import { ApiService } from '../api/api.service';
import { ProcessService } from '../../features/processes/services/process.service';

export interface AuthUser {
  email: string;
  role: string;
  fullName: string;
}

type LoginResponseData = LoginResponse & {
  userEmail?: string;
};

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly tokenStorageKey = 'auth_token';
  private readonly userStorageKey = 'auth_user';
  private readonly sessionStorageKey = 'auth_session';

  private readonly api = inject(ApiService);
  private readonly tasks = inject(ProcessService);
  private readonly isBrowser: boolean;

  // Token persistido en localStorage y expuesto como Signal
  readonly token = signal<string | null>(null);
  readonly currentUser = signal<AuthUser | null>(null);
  readonly currentRole = signal<string | null>(null);

  constructor(@Inject(PLATFORM_ID) private platformId: Object) {
    this.isBrowser = isPlatformBrowser(this.platformId);
    this.token.set(this.isBrowser ? localStorage.getItem(this.tokenStorageKey) : null);
    this.currentUser.set(this.readStoredUser());
    this.currentRole.set(this.currentUser()?.role ?? this.decodeRoleFromToken());
    this.rehydrateSessionFromStorage();
  }

  login(credentials: LoginRequest): Observable<LoginResponse> {
    return this.api.post<LoginResponse>('/auth/login', credentials).pipe(
      tap((res) => {
        const response = res as LoginResponseData;
        this.setSession(response);
        this.setToken(response.token);

        const resolvedEmail = response.email ?? response.userEmail ?? credentials.email;
        const resolvedRole = this.normalizeRole(response.role) ?? this.currentRole() ?? this.decodeRoleFromToken();
        const resolvedFullName = response.fullName ?? resolvedEmail;

        if (resolvedRole) {
          this.setUser({
            email: resolvedEmail,
            role: resolvedRole,
            fullName: resolvedFullName,
          });
        }

        this.tasks.warmupAvailableTasks().subscribe();
      }),
    );
  }

  setToken(token: string) {
    if (this.isBrowser) {
      localStorage.setItem(this.tokenStorageKey, token);
    }
    this.token.set(token);
    this.currentRole.set(this.decodeRoleFromToken() ?? this.currentRole());
  }

  clear() {
    if (this.isBrowser) {
      localStorage.removeItem(this.tokenStorageKey);
      localStorage.removeItem(this.userStorageKey);
      localStorage.removeItem(this.sessionStorageKey);
    }
    this.token.set(null);
    this.currentUser.set(null);
    this.currentRole.set(null);
  }

  getToken(): string | null {
    if (this.token()) {
      return this.token();
    }

    if (!this.isBrowser) {
      return null;
    }

    const tokenFromStorage = localStorage.getItem(this.tokenStorageKey) ?? this.readStoredSession()?.token ?? null;
    if (!tokenFromStorage) {
      return null;
    }

    this.token.set(tokenFromStorage);
    return tokenFromStorage;
  }

  getCurrentUserId(): string {
    const payload = this.decodeJwtPayload(this.getToken() ?? '');
    if (!payload) {
      return this.currentUser()?.email ?? '';
    }

    const userId = payload['userId'] ?? payload['sub'];
    return typeof userId === 'string' ? userId : (this.currentUser()?.email ?? '');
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
      localStorage.setItem(this.userStorageKey, JSON.stringify({ ...user, role: normalizedRole }));
    }
    this.currentUser.set({ ...user, role: normalizedRole });
    this.currentRole.set(normalizedRole);
  }

  private readStoredUser(): AuthUser | null {
    if (!this.isBrowser) return null;

    const raw = localStorage.getItem(this.userStorageKey);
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

  private normalizeRole(role: string | null | undefined): string | null {
    if (typeof role !== 'string') return null;

    const trimmed = role.trim();
    if (!trimmed) return null;

    const upper = trimmed.toUpperCase();
    if (upper === 'ROLE_ADMIN' || upper === 'ADMIN') return 'ROLE_ADMIN';
    if (upper === 'ROLE_FUNCIONARIO' || upper === 'FUNCIONARIO') return 'ROLE_FUNCIONARIO';
    if (upper.startsWith('ROLE_')) return upper;

    return `ROLE_${upper}`;
  }

  private rehydrateSessionFromStorage(): void {
    if (!this.isBrowser) {
      return;
    }

    const storedSession = this.readStoredSession();
    const tokenFromStorage = storedSession?.token ?? localStorage.getItem(this.tokenStorageKey);
    if (!tokenFromStorage) {
      this.clear();
      return;
    }

    const payload = this.decodeJwtPayload(tokenFromStorage);
    if (!payload) {
      this.clear();
      return;
    }

    const exp = payload['exp'];
    if (typeof exp === 'number') {
      const nowSeconds = Math.floor(Date.now() / 1000);
      if (exp <= nowSeconds) {
        this.clear();
        return;
      }
    }

    this.token.set(tokenFromStorage);

    if (storedSession) {
      this.currentUser.set({
        email: storedSession.email,
        role: this.normalizeRole(storedSession.role) ?? storedSession.role,
        fullName: storedSession.fullName,
      });
    }

    const currentUser = this.currentUser();
    if (!currentUser) {
      const email = typeof payload['sub'] === 'string' ? payload['sub'] : '';
      const role = this.decodeRoleFromToken();
      const fullName = typeof payload['fullName'] === 'string' ? payload['fullName'] : '';

      if (email && role) {
        this.setUser({ email, role, fullName: fullName || email });
      }
    }

    this.currentRole.set(this.decodeRoleFromToken() ?? this.currentUser()?.role ?? null);
  }

  private setSession(session: LoginResponse): void {
    if (!this.isBrowser) {
      return;
    }

    localStorage.setItem(this.sessionStorageKey, JSON.stringify(session));
  }

  private readStoredSession(): LoginResponse | null {
    if (!this.isBrowser) {
      return null;
    }

    const raw = localStorage.getItem(this.sessionStorageKey);
    if (!raw) {
      return null;
    }

    try {
      const parsed = JSON.parse(raw) as Partial<LoginResponse>;
      if (!parsed.token || !parsed.email || !parsed.role || !parsed.fullName) {
        return null;
      }
      return {
        token: parsed.token,
        email: parsed.email,
        role: parsed.role,
        fullName: parsed.fullName,
      };
    } catch {
      return null;
    }
  }
}
