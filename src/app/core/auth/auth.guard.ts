import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

export const authGuard: CanActivateFn = (route) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.isAuthenticated()) {
    return router.createUrlTree(['/login']);
  }

  const expectedRole = route.data['role'];
  if (typeof expectedRole === 'string' && !auth.hasRole(expectedRole)) {
    return router.createUrlTree(['/login']);
  }

  return true;
};
