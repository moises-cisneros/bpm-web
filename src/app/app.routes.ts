import { Routes } from '@angular/router';
import { authGuard } from './core/auth/auth.guard';

export const routes: Routes = [
	{
		path: '',
		pathMatch: 'full',
		redirectTo: 'login',
	},
	{
		path: 'login',
		loadComponent: () => import('./features/auth/login.component').then((m) => m.LoginComponent),
	},
	{
		path: 'designer/:id',
		canActivate: [authGuard],
		data: { role: 'ROLE_ADMIN' },
		loadComponent: () => import('./features/policy-designer/policy-designer.component').then((m) => m.PolicyDesignerComponent),
	},
	{
		path: '**',
		redirectTo: 'login',
	},
];
