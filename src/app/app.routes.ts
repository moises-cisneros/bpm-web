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
} from './core/guards/feature-flag.guard';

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
        canActivate: [diagramEditorGuard],
        loadComponent: () => import('./features/policy-designer/policy-designer.component').then((m) => m.PolicyDesignerComponent),
      },
      {
        path: 'kpi',
        loadComponent: () => import('./features/kpi/kpi.component').then((m) => m.KpiComponent),
      },
      {
        path: 'departments',
        canActivate: [deptManagementGuard],
        loadComponent: () => import('./features/departments/department-list/department-list.component').then((m) => m.DepartmentListComponent),
      },
      {
        path: 'departments/new',
        canActivate: [deptManagementGuard],
        loadComponent: () => import('./features/departments/department-form/department-form.component').then((m) => m.DepartmentFormComponent),
      },
      {
        path: 'departments/:id/edit',
        canActivate: [deptManagementGuard],
        loadComponent: () => import('./features/departments/department-form/department-form.component').then((m) => m.DepartmentFormComponent),
      },
      {
        path: 'admin/users',
        canActivate: [deptManagementGuard],
        loadComponent: () => import('./features/users/components/user-list/user-list.component').then((m) => m.UserListComponent),
      },
      {
        path: 'admin/users/new',
        canActivate: [deptManagementGuard],
        loadComponent: () => import('./features/users/components/user-form/user-form.component').then((m) => m.UserFormComponent),
      },
      {
        path: 'admin/users/:id/edit',
        canActivate: [deptManagementGuard],
        loadComponent: () => import('./features/users/components/user-form/user-form.component').then((m) => m.UserFormComponent),
      },
      {
        path: 'admin/dashboard',
        canActivate: [analyticsDashboardGuard],
        loadComponent: () => import('./features/admin-dashboard/analytics-dashboard.component').then((m) => m.AnalyticsDashboardComponent),
      },
      {
        path: 'admin/reports',
        canActivate: [nlReportsGuard],
        loadComponent: () => import('./features/admin-dashboard/reports/nl-report.component').then((m) => m.NlReportComponent),
      },
      {
        path: 'admin/audit',
        canActivate: [documentAuditGuard],
        loadComponent: () => import('./features/document-repository/audit-log/audit-log.component').then((m) => m.AuditLogComponent),
      },
    ],
  },
  {
    path: 'funcionario',
    canActivate: [funcionarioAuthGuard],
    loadComponent: () => import('./features/layout/funcionario-layout.component').then((m) => m.FuncionarioLayoutComponent),
    children: [
      {
        path: '',
        canActivate: [funcionarioDashboardGuard],
        loadComponent: () => import('./features/funcionario-dashboard/task-list/task-list.component').then((m) => m.TaskListComponent),
      },
      {
        path: 'tasks/:id',
        canActivate: [funcionarioDashboardGuard],
        loadComponent: () => import('./features/funcionario-dashboard/task-detail/task-detail.component').then((m) => m.TaskDetailComponent),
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
    redirectTo: 'dashboard',
  },
];
