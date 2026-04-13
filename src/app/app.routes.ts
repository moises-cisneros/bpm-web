import { Routes } from '@angular/router';
import { authGuard } from './core/auth/auth.guard';

export const routes: Routes = [
	{
		path: '',
		pathMatch: 'full',
		redirectTo: 'dashboard',
	},
	{
		path: 'login',
		loadComponent: () => import('./features/auth/login.component').then((m) => m.LoginComponent),
	},
	{
		path: '',
		canActivate: [authGuard],
		data: { role: 'ROLE_ADMIN' },
		loadComponent: () => import('./features/layout/admin-layout.component').then((m) => m.AdminLayoutComponent),
		children: [
			{
				path: 'dashboard',
				loadComponent: () => import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
			},
			{
				path: 'policies',
				loadComponent: () => import('./features/policies/policies.component').then((m) => m.PoliciesComponent),
			},
			{
				path: 'policies/:id/editor',
				loadComponent: () => import('./features/policy-designer/policy-designer.component').then((m) => m.PolicyDesignerComponent),
			},
			{
				path: 'kpi',
				loadComponent: () => import('./features/kpi/kpi.component').then((m) => m.KpiComponent),
			},
		],
	},
	{
		path: '**',
		redirectTo: 'dashboard',
	},
];
