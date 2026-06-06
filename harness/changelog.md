# changelog.md — bpm-web

**Repositorio:** `bpm-web`

---

## [2.1.0] — Junio 2026 — Implementación Ciclo 2 (WEB-01 → WEB-34)

### Agregado

#### Épica 1 — Editor de diagramas y colaboración
- `DiagramService` (`features/policy-designer/services/diagram.service.ts`): serialización explícita `goJsModelToApiFormat` / `apiFormatToGoJsModel`, `BehaviorSubject` de estado.
- `DiagramWsService` (`features/policy-designer/services/diagram-ws.service.ts`): STOMP `/topic/policy/{policyId}` y publish `/app/diagram/{policyId}`.
- `CollaborationIndicatorComponent`: avatares de presencia de colaboradores.
- `AiCommandPanelComponent`: texto + MediaRecorder + overlay/spinner durante procesamiento IA.
- Paleta FORK/JOIN en `palette-sidebar.component.ts` con plantillas bar en `diagram-factory.ts`.
- `NodePanelComponent` + `FormBuilderComponent` con drag-and-drop para orden de campos.

#### Épica 2 — Departamentos y formularios
- `DepartmentListComponent` y `DepartmentFormComponent` con ABM HTTP y asignación de funcionarios.
- `DepartmentAdminService` con CRUD completo.
- `ConfirmationDialogService` centralizado (SweetAlert2) para confirmación de eliminación.

#### Épica 3 — Panel del funcionario
- `TaskListComponent` con filtros por estado y colores semánticos.
- `TaskDetailComponent` con `DynamicFormComponent` y grabación de voz → `/api/v1/ai/voice/form-fill`.
- `TaskService` con `listenForNewTasks()` vía STOMP `/topic/tasks/{userId}` y toast SweetAlert2.
- `funcionarioAuthGuard` para acceso ROLE_FUNCIONARIO / ROLE_ADMIN.

#### Épica 4 — Gestión documental
- `FileUploadComponent` con barra de progreso y POST multipart.
- `DocumentListComponent`, `DocumentViewerComponent`, `DocumentsPageComponent`.
- `AuditLogComponent` con filtros por trámite, usuario, acción y fechas.
- `DocumentsService` para listado, URL firmada y auditoría.

#### Épica 7 — Reportes NL
- `NlReportComponent` con entrada texto/voz, tabla de resultados y exportación CSV.

#### Épica 8 — Dashboard analítico y ML
- `KpiOverviewComponent`, `BottleneckChartComponent`, `AnalyticsFiltersComponent`.
- `AnalyticsDashboardComponent` integrando KPIs, cuellos de botella y filtros.
- `RiskIndicatorComponent`, `RiskAssessmentListComponent`, `PriorityRecommendationComponent`.
- `AnalyticsService` para endpoints de analytics e IA.

#### Shared
- `DynamicFormComponent`: TEXT, NUMBER, DATE, BOOLEAN, SELECT, IMAGE, SIGNATURE.
- Modelos: `form-schema.model.ts`, `document.models.ts`, `analytics.models.ts`.

### Modificado

- `app.routes.ts`: rutas `/departments`, `/admin/dashboard`, `/admin/reports`, `/admin/audit`, `/funcionario/*`.
- `feature-flag.guard.ts`: guards por feature flag (`deptManagementGuard`, `funcionarioDashboardGuard`, etc.).
- `HarnessService`: flags habilitados para desarrollo local.
- `policy-designer.component.ts`: integración de colaboración, panel IA, node panel.
- `diagram-command.service.ts`: endpoint `/api/v1/ai/diagram/execute-command`.
- `auth.service.ts`: método `getCurrentUserId()`.
- `tokens.css`: tokens semánticos `--status-pending/active/done/blocked`.

### Tareas completadas

- WEB-01 a WEB-34 marcadas como `DONE` en `harness/tasks.yaml`.

---

## [2.0.0] — Junio 2026 — Ciclo 2

### Agregado

- Implementación de `HarnessService` para la gestión centralizada de Feature Flags.
- Creación de `diagramEditorGuard` (`feature-flag.guard.ts`) para proteger la ruta del editor de políticas (`ff_policy_diagram_editor`).
- Editor de diagrama GoJS con swimlanes (calles por departamento), paleta de nodos (START, END, ACTION, DECISION, FORK, JOIN).
- Colaboración en tiempo real con rx-stomp: suscripción a `/topic/policy/{policyId}` para deltas de diagrama.
- Sistema de tokens CSS completo (light/dark mode) en `_variables.scss`.
- SweetAlert2 encapsulado en ConfirmationDialogService.

### Modificado

- Guards de rutas: migrados a función `CanActivateFn` (Angular 17+) con verificación de Feature Flags.
- Todos los componentes migrados a Standalone Components (eliminados NgModules).

---

## [1.0.0] — Ciclo 1 (Primer Parcial)

### Agregado

- Login, guard de rutas básico.
- Lista de políticas y CRUD básico.
- Editor de diagrama GoJS versión inicial (sin swimlanes colaborativas).
- Panel básico del funcionario.
