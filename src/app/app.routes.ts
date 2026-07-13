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
  customer360Guard,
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
        loadComponent: () => import('./features/policy-designer/components/editor-page/editor-page.component').then((m) => m.EditorPageComponent),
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
        canActivate: [deptManagementGuard], // Assuming ff_user_lifecycle is checked or maybe a new guard, but we can reuse deptManagementGuard for now
        loadComponent: () => import('./features/departments/user-admin/user-admin.component').then((m) => m.UserAdminComponent),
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
      {
        path: 'admin/customers',
        canActivate: [customer360Guard],
        loadComponent: () => import('./features/customer-360/customer-360-view.component').then((m) => m.Customer360ViewComponent),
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
