import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root',
})
export class HarnessService {
  private featureFlags: Record<string, boolean> = {
    ff_policy_diagram_editor: true,
    ff_collaborative_diagram_editing: true,
    ff_ai_voice_diagram_builder: true,
    ff_dept_management: true,
    ff_node_form_builder: true,
    ff_funcionario_dashboard: true,
    ff_document_repository_s3: true,
    ff_document_audit_log: true,
    ff_ai_natural_language_reports: true,
    ff_analytics_dashboard: true,
    ff_ml_predictive_engine: true,
    ff_customer_360_view: true,
    ff_user_lifecycle: true,
    ff_task_reassignment: true,
    ff_customer_view: true,
  };

  isEnabled(flag: string): boolean {
    return this.featureFlags[flag] ?? false;
  }
}
