import { inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

export const authGuard: CanActivateFn = (route) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const platformId = inject(PLATFORM_ID);

  // En SSR no hay localStorage; dejamos pasar para que el cliente rehidrate sesión tras F5.
  if (!isPlatformBrowser(platformId)) {
    return true;
  }

  if (!auth.isAuthenticated()) {
    return router.createUrlTree(['/login']);
  }

  const expectedRole = route.data['role'];
  if (typeof expectedRole === 'string' && !auth.hasRole(expectedRole)) {
    return router.createUrlTree(['/login']);
  }

  return true;
};

export const funcionarioAuthGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const platformId = inject(PLATFORM_ID);

  if (!isPlatformBrowser(platformId)) {
    return true;
  }

  if (!auth.isAuthenticated()) {
    return router.createUrlTree(['/login']);
  }

  if (auth.hasRole('ROLE_FUNCIONARIO') || auth.hasRole('ROLE_ADMIN')) {
    return true;
  }

  return router.createUrlTree(['/login']);
};
