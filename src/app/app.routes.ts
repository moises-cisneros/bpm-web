import { Routes } from '@angular/router';
import { authGuard, funcionarioAuthGuard } from './core/auth/auth.guard';
import {
  analyticsDashboardGuard,
  deptManagementGuard,
  diagramEditorGuard,
  documentAuditGuard,
  documentRepositoryGuard,
  funcionarioDashboardGuard,
  nlReportsGuard,
  customerViewGuard,
} from './core/guards/feature-flag.guard';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'home',
  },
  {
    path: 'login',
    loadComponent: () => import('./core/auth/login.component').then((m) => m.LoginComponent),
  },
  {
    path: '',
    canActivate: [authGuard],
    data: { role: 'ROLE_ADMIN' },
    loadComponent: () => import('./features/layout/admin-layout/admin-layout.component').then((m) => m.AdminLayoutComponent),
    children: [
      {
        path: 'home',
        loadComponent: () => import('./features/home/home.component').then((m) => m.HomeComponent),
      },
      {
        path: 'policies',
        loadComponent: () => import('./features/policies/policies.component').then((m) => m.PoliciesComponent),
      },
      {
        path: 'policies/:id/editor',
        canActivate: [diagramEditorGuard],
        loadComponent: () => import('./features/policy-designer/components/editor-page/editor-page.component').then((m) => m.EditorPageComponent),
      },
      {
        path: 'kpi',
        loadComponent: () => import('./features/analytics/kpi-dashboard/kpi.component').then((m) => m.KpiComponent),
      },
      {
        path: 'departments',
        canActivate: [deptManagementGuard],
        loadComponent: () => import('./features/departments/pages/department-list-page.component').then((m) => m.DepartmentListPageComponent),
      },
      {
        path: 'departments/new',
        canActivate: [deptManagementGuard],
        loadComponent: () => import('./features/departments/pages/department-form-page.component').then((m) => m.DepartmentFormPageComponent),
      },
      {
        path: 'departments/:id/edit',
        canActivate: [deptManagementGuard],
        loadComponent: () => import('./features/departments/pages/department-form-page.component').then((m) => m.DepartmentFormPageComponent),
      },
      {
        path: 'users',
        canActivate: [deptManagementGuard], // Assuming ff_user_lifecycle is checked or maybe a new guard, but we can reuse deptManagementGuard for now
        loadComponent: () => import('./features/users/pages/user-list-page.component').then((m) => m.UserListPageComponent),
      },
      {
        path: 'users/new',
        canActivate: [deptManagementGuard],
        loadComponent: () => import('./features/users/pages/user-form-page.component').then((m) => m.UserFormPageComponent),
      },
      {
        path: 'users/:id/edit',
        canActivate: [deptManagementGuard],
        loadComponent: () => import('./features/users/pages/user-form-page.component').then((m) => m.UserFormPageComponent),
      },
      {
        path: 'analytics',
        canActivate: [analyticsDashboardGuard],
        loadComponent: () => import('./features/analytics/analytics-dashboard.component').then((m) => m.AnalyticsDashboardComponent),
      },
      {
        path: 'reports',
        canActivate: [nlReportsGuard],
        loadComponent: () => import('./features/analytics/reports/nl-report.component').then((m) => m.NlReportComponent),
      },
      {
        path: 'audit',
        canActivate: [documentAuditGuard],
        loadComponent: () => import('./features/analytics/audit-log/audit-log.component').then((m) => m.AuditLogComponent),
      },
      {
        path: 'customers',
        canActivate: [customerViewGuard],
        loadComponent: () => import('./features/customer/pages/customer-page.component').then((m) => m.CustomerPageComponent),
      },
    ],
  },
  {
    path: 'funcionario',
    canActivate: [funcionarioAuthGuard],
    loadComponent: () => import('./features/layout/funcionario-layout/funcionario-layout.component').then((m) => m.FuncionarioLayoutComponent),
    children: [
      {
        path: '',
        canActivate: [funcionarioDashboardGuard],
        loadComponent: () => import('./features/processes/process-list/process-list.component').then((m) => m.ProcessListComponent),
      },
      {
        path: 'tasks/:id',
        canActivate: [funcionarioDashboardGuard],
        loadComponent: () => import('./features/processes/process-detail/process-detail.component').then((m) => m.ProcessDetailComponent),
      },
      {
        path: 'documents',
        canActivate: [documentRepositoryGuard],
        loadComponent: () => import('./features/document-repository/documents-page.component').then((m) => m.DocumentsPageComponent),
      },
    ]
  },
  {
    path: '**',
    redirectTo: 'home',
  },
];
