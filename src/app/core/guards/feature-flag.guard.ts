import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { HarnessService } from '../harness/harness.service';

export const diagramEditorGuard: CanActivateFn = () => {
  const harness = inject(HarnessService);
  const router = inject(Router);

  return harness.isEnabled('ff_policy_diagram_editor')
    ? true
    : router.createUrlTree(['/dashboard']);
};

export const createFeatureFlagGuard = (flag: string, fallback = '/dashboard'): CanActivateFn => () => {
  const harness = inject(HarnessService);
  const router = inject(Router);

  return harness.isEnabled(flag)
    ? true
    : router.createUrlTree([fallback]);
};

export const deptManagementGuard = createFeatureFlagGuard('ff_dept_management');
export const funcionarioDashboardGuard = createFeatureFlagGuard('ff_funcionario_dashboard', '/login');
export const documentRepositoryGuard = createFeatureFlagGuard('ff_document_repository_s3', '/funcionario');
export const documentAuditGuard = createFeatureFlagGuard('ff_document_audit_log');
export const nlReportsGuard = createFeatureFlagGuard('ff_ai_natural_language_reports');
export const analyticsDashboardGuard = createFeatureFlagGuard('ff_analytics_dashboard');
export const customer360Guard = createFeatureFlagGuard('ff_customer_360_view');
