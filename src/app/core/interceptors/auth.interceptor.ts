import { inject } from '@angular/core';
import { HttpInterceptorFn } from '@angular/common/http';
import { AuthService } from '../auth/auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const tokenFromSession = (() => {
    if (typeof localStorage === 'undefined') {
      return null;
    }

    const raw = localStorage.getItem('auth_session');
    if (!raw) {
      return null;
    }

    try {
      const parsed = JSON.parse(raw) as { token?: unknown };
      return typeof parsed.token === 'string' ? parsed.token : null;
    } catch {
      return null;
    }
  })();

  const token = auth.getToken()
    ?? tokenFromSession
    ?? (typeof localStorage !== 'undefined' ? localStorage.getItem('auth_token') : null);
  if (!token) return next(req);

  const authReq = req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
  return next(authReq);
};
