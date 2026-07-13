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
    redirectTo: 'dashboard',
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
        path: 'dashboard',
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
        loadComponent: () => import('./features/departments/components/department-list/department-list.component').then((m) => m.DepartmentListComponent),
      },
      {
        path: 'departments/new',
        canActivate: [deptManagementGuard],
        loadComponent: () => import('./features/departments/components/department-form/department-form.component').then((m) => m.DepartmentFormComponent),
      },
      {
        path: 'departments/:id/edit',
        canActivate: [deptManagementGuard],
        loadComponent: () => import('./features/departments/components/department-form/department-form.component').then((m) => m.DepartmentFormComponent),
      },
      {
        path: 'admin/users',
        canActivate: [deptManagementGuard], // Assuming ff_user_lifecycle is checked or maybe a new guard, but we can reuse deptManagementGuard for now
        loadComponent: () => import('./features/users/user-list/user-admin.component').then((m) => m.UserAdminComponent),
      },
      {
        path: 'admin/dashboard',
        canActivate: [analyticsDashboardGuard],
        loadComponent: () => import('./features/analytics/analytics-dashboard.component').then((m) => m.AnalyticsDashboardComponent),
      },
      {
        path: 'admin/reports',
        canActivate: [nlReportsGuard],
        loadComponent: () => import('./features/analytics/reports/nl-report.component').then((m) => m.NlReportComponent),
      },
      {
        path: 'admin/audit',
        canActivate: [documentAuditGuard],
        loadComponent: () => import('./features/analytics/audit-log/audit-log.component').then((m) => m.AuditLogComponent),
      },
      {
        path: 'admin/customers',
        canActivate: [customerViewGuard],
        loadComponent: () => import('./features/customer/customer-view.component').then((m) => m.CustomerViewComponent),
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
    redirectTo: 'dashboard',
  },
];
