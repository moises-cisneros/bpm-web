# architecture.md — bpm-web (Angular)

**Proyecto:** FlowGov — Motor de Políticas de Negocio con IA  
**Repositorio:** `bpm-web`  
**Stack:** Angular 17+ · rx-stomp · @stomp/stompjs · GoJS · SweetAlert2 · lucide-angular  
**Versión:** 2.0 (Ciclo 1 + Ciclo 2)

---

## 1. Responsabilidades del Repositorio

`bpm-web` es la **aplicación web SPA (Single Page Application)** que sirve como interfaz para Administradores y Funcionarios de FlowGov.

| Funcionalidad | Actor | Descripción |
|---|---|---|
| Editor visual de diagramas | Administrador | Canvas GoJS con calles (swimlanes), nodos y conectores |
| Colaboración en tiempo real | Administrador | Sincronización de diagrama vía STOMP |
| Panel del funcionario | Funcionario | Lista de tareas, formulario dinámico, marcado de completado |
| Constructor de formularios | Administrador | Definir campos por nodo de política |
| Dashboard analítico | Administrador | KPIs, cuellos de botella, métricas |
| Reportes por lenguaje natural | Administrador | Consulta NLP + visualización tabular |
| Gestión documental y Colaborativa | Funcionario | Upload/Download (S3) y edición colaborativa segura (Etherpad iframe) |
| Visión 360 del Cliente | Administrador / Atención | Vista centralizada de clientes y sus trámites con SLA |
| Gestión Organizacional | Administrador | Ciclo de vida (Soft-delete) y reasignación masiva de tareas |

---

## 2. Estructura de Módulos (Feature-first)

```
bpm-web/
├── src/
│   ├── app/
│   │   ├── app.component.ts
│   │   ├── app.routes.ts                     # Rutas raíz con guards
│   │   │
│   │   ├── core/                             # Singleton services (módulo lazy: NO)
│   │   │   ├── auth/
│   │   │   │   ├── auth.service.ts           # Login, logout, JWT storage
│   │   │   │   ├── jwt-interceptor.ts        # Adjunta Bearer token a HTTP requests
│   │   │   │   └── auth.guard.ts             # Protección de rutas por rol
│   │   │   ├── api/
│   │   │   │   └── api.service.ts            # Base URL + HttpClient wrapper
│   │   │   └── websocket/
│   │   │       └── stomp.service.ts          # Singleton rx-stomp (STOMP/SockJS)
│   │   │
│   │   ├── shared/                           # Componentes, pipes y utilidades reutilizables
│   │   │   ├── components/
│   │   │   │   ├── dynamic-form/             # Renderer de formulario dinámico (por nodo)
│   │   │   │   ├── file-upload/              # Componente de upload de documentos
│   │   │   │   └── confirmation-dialog/      # Wrapper de SweetAlert2
│   │   │   ├── pipes/
│   │   │   │   └── status-label.pipe.ts
│   │   │   └── models/
│   │   │       ├── policy.model.ts
│   │   │       ├── process-instance.model.ts
│   │   │       └── task-record.model.ts
│   │   │
│   │   ├── features/
│   │   │   │
│   │   │   ├── auth/                         # Feature: Autenticación
│   │   │   │   ├── login/
│   │   │   │   │   └── login.component.ts
│   │   │   │   ├── register/                 # Auto-registro (CLIENTE)
│   │   │   │   │   └── register.component.ts
│   │   │   │   └── auth.routes.ts
│   │   │   │
│   │   │   ├── policy-designer/              # Feature: Editor de Diagramas (GoJS)
│   │   │   │   ├── diagram-canvas/
│   │   │   │   │   ├── diagram-canvas.component.ts    # GoJS canvas principal
│   │   │   │   │   └── diagram-canvas.component.html
│   │   │   │   ├── node-panel/               # Panel lateral: propiedades del nodo
│   │   │   │   │   └── node-panel.component.ts
│   │   │   │   ├── ai-command-panel/         # Panel de comandos IA (texto + voz)
│   │   │   │   │   └── ai-command-panel.component.ts
│   │   │   │   ├── collaboration-indicator/  # Avatares de colaboradores conectados
│   │   │   │   │   └── collaboration-indicator.component.ts
│   │   │   │   ├── services/
│   │   │   │   │   ├── diagram.service.ts    # GoJS model state management
│   │   │   │   │   └── diagram-ws.service.ts # STOMP: subscribe/publish de eventos
│   │   │   │   └── policy-designer.routes.ts
│   │   │   │
│   │   │   ├── funcionario-dashboard/        # Feature: Panel del Funcionario
│   │   │   │   ├── task-list/
│   │   │   │   │   └── task-list.component.ts
│   │   │   │   ├── task-detail/              # Formulario dinámico + audio + docs
│   │   │   │   │   └── task-detail.component.ts
│   │   │   │   ├── services/
│   │   │   │   │   └── task.service.ts       # HTTP + STOMP notifications
│   │   │   │   └── funcionario-dashboard.routes.ts
│   │   │   │
│   │   │   ├── admin-dashboard/              # Feature: Dashboard Analítico
│   │   │   │   ├── kpi-overview/
│   │   │   │   ├── bottleneck-chart/
│   │   │   │   ├── customer-360-view/        # Visión 360 del Cliente
│   │   │   │   ├── reports/
│   │   │   │   │   └── nl-report.component.ts # Reporte por lenguaje natural
│   │   │   │   └── admin-dashboard.routes.ts
│   │   │   │
│   │   │   ├── document-repository/          # Feature: Gestión Documental
│   │   │   │   ├── document-list/            # S3 Drawer view
│   │   │   │   ├── document-viewer/
│   │   │   │   ├── etherpad-iframe/          # Edición Colaborativa
│   │   │   │   └── audit-log/
│   │   │   │
│   │   │   └── departments/                  # Feature: Administración Organizacional
│   │   │       ├── department-list/
│   │   │       ├── department-form/
│   │   │       ├── user-admin/               # ABM Usuarios y Soft Delete
│   │   │       └── task-reassignment/        # Modales de reasignación masiva
│   │   │
│   │   └── environments/
│   │       ├── environment.ts
│   │       └── environment.prod.ts
│   │
│   ├── styles/
│   │   ├── styles.scss                       # Tokens CSS + reset + typography
│   │   ├── _variables.scss                   # Tokens de color y espaciado
│   │   ├── _components.scss                  # Clases de componentes reutilizables
│   │   └── _gojs-overrides.scss              # Customización del canvas GoJS
│   │
│   └── assets/
│       └── icons/                            # Lucide icons (via lucide-angular)
│
├── angular.json
└── package.json
```

---

## 3. Implementación WebSocket con rx-stomp

### 3.1 Configuración Global (core/websocket/stomp.service.ts)

```typescript
import { Injectable } from '@angular/core';
import { RxStomp, RxStompConfig } from '@stomp/rx-stomp';
import { environment } from '@environments/environment';

@Injectable({ providedIn: 'root' })
export class StompService extends RxStomp {
  
  constructor() {
    super();
    this.configure(this.buildConfig());
    this.activate();
  }
  
  private buildConfig(): RxStompConfig {
    return {
      brokerURL: environment.wsUrl,                      // ws://localhost:8080/ws
      connectHeaders: {
        Authorization: `Bearer ${this.getToken()}`
      },
      heartbeatIncoming: 0,
      heartbeatOutgoing: 20000,
      reconnectDelay: 5000,
      debug: (msg: string) => {
        if (!environment.production) console.debug(`[STOMP] ${msg}`);
      }
    };
  }
  
  private getToken(): string {
    return localStorage.getItem('accessToken') ?? '';
  }
}
```

### 3.2 Uso en Diagram Collaboration Service

```typescript
@Injectable({ providedIn: 'root' })
export class DiagramWsService {
  
  constructor(private stomp: StompService) {}
  
  // Suscribirse a cambios de diagrama de una política
  onDiagramChanges(policyId: string): Observable<DiagramEvent> {
    return this.stomp.watch(`/topic/policy/${policyId}`).pipe(
      map(msg => JSON.parse(msg.body) as DiagramEvent)
    );
  }
  
  // Publicar un cambio al servidor
  publishDiagramEvent(policyId: string, event: DiagramEvent): void {
    this.stomp.publish({
      destination: `/app/diagram/${policyId}`,
      body: JSON.stringify(event)
    });
  }
}
```

### 3.3 Uso en Task Notifications Service

```typescript
@Injectable({ providedIn: 'root' })
export class TaskService {
  
  constructor(
    private stomp: StompService,
    private http: HttpClient,
    private auth: AuthService
  ) {}
  
  // Suscribirse a nuevas tareas del funcionario actual
  listenForNewTasks(): Observable<TaskNotification> {
    const userId = this.auth.getCurrentUserId();
    return this.stomp.watch(`/topic/tasks/${userId}`).pipe(
      map(msg => JSON.parse(msg.body) as TaskNotification),
      tap(notification => {
        // Disparar SweetAlert2 cuando llega una nueva tarea
        Swal.fire({
          title: '¡Nueva tarea asignada!',
          text: notification.taskName,
          icon: 'info',
          toast: true,
          position: 'top-end',
          timer: 5000
        });
      })
    );
  }
  
  // Obtener tareas activas del funcionario (HTTP)
  getMyTasks(status?: TaskStatus): Observable<TaskRecord[]> {
    const params = status ? { status } : {};
    return this.http.get<TaskRecord[]>('/api/tasks', { params });
  }
}
```

---

## 4. Editor de Diagramas — GoJS

### Configuración del Canvas (diagram-canvas.component.ts)

```typescript
// Paleta de nodos disponibles en el editor
const NODE_TEMPLATES = {
  'START':    { shape: 'Circle',   color: '#137333', label: 'Inicio' },
  'END':      { shape: 'Circle',   color: '#C5221F', label: 'Fin' },
  'ACTION':   { shape: 'Rectangle', color: '#1A73E8', label: '' },
  'DECISION': { shape: 'Diamond',  color: '#B06000', label: '' },
  'FORK':     { shape: 'Rectangle', color: '#475569', label: '', isBar: true },
  'JOIN':     { shape: 'Rectangle', color: '#475569', label: '', isBar: true },
  'SWIMLANE': { shape: 'Group',    color: '#F8F9FA', label: '' }
};

// Serialización del modelo GoJS al formato de la API
function goJsModelToApiFormat(diagram: go.Diagram): PolicyGraph {
  const nodes = diagram.nodes.toArray().map(node => ({
    id: node.data.key,
    type: node.data.type,
    label: node.data.label,
    departmentId: node.data.departmentId,
    parentId: node.data.group ?? null,
    formSchema: node.data.formSchema ?? [],
    documentPermission: node.data.documentPermission ?? 'VIEW_ONLY'
  }));
  
  const edges = diagram.links.toArray().map(link => ({
    id: link.data.key,
    sourceNodeId: link.data.from,
    targetNodeId: link.data.to,
    condition: link.data.condition ?? null,
    label: link.data.label ?? ''
  }));
  
  return { nodes, edges };
}
```

---

## 5. Guards de Rutas por Rol

```typescript
// auth.guard.ts
export const adminGuard: CanActivateFn = (route, state) => {
  const auth = inject(AuthService);
  if (auth.hasRole('ADMINISTRADOR')) return true;
  return inject(Router).createUrlTree(['/login']);
};

export const funcionarioGuard: CanActivateFn = (route, state) => {
  const auth = inject(AuthService);
  if (auth.hasRole('FUNCIONARIO') || auth.hasRole('ADMINISTRADOR')) return true;
  return inject(Router).createUrlTree(['/login']);
};

// app.routes.ts
export const routes: Routes = [
  { path: 'login', loadChildren: () => import('./features/auth/auth.routes') },
  {
    path: 'admin',
    canActivate: [adminGuard],
    children: [
      { path: 'policies', loadChildren: () => import('./features/policy-designer/policy-designer.routes') },
      { path: 'dashboard', loadChildren: () => import('./features/admin-dashboard/admin-dashboard.routes') },
      { path: 'departments', loadChildren: () => import('./features/departments/departments.routes') }
    ]
  },
  {
    path: 'funcionario',
    canActivate: [funcionarioGuard],
    loadChildren: () => import('./features/funcionario-dashboard/funcionario-dashboard.routes')
  }
];
```

---

## 6. JWT Interceptor

```typescript
// jwt-interceptor.ts
export const jwtInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const token = auth.getAccessToken();
  
  // No adjuntar token a rutas de auth ni al AI Service public endpoints
  if (req.url.includes('/api/auth') || req.url.includes('/api/ai/mcp')) {
    return next(req);
  }
  
  const authReq = token
    ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : req;
  
  return next(authReq).pipe(
    catchError(err => {
      if (err.status === 401) {
        // Token expirado → intentar refresh
        return auth.refreshToken().pipe(
          switchMap(() => next(req.clone({ 
            setHeaders: { Authorization: `Bearer ${auth.getAccessToken()}` }
          })))
        );
      }
      return throwError(() => err);
    })
  );
};
```

---

## 7. Feature Flags (Harness) en Angular

```typescript
// harness.service.ts
@Injectable({ providedIn: 'root' })
export class HarnessService {
  private flags: Record<string, boolean> = {};
  
  async initialize(): Promise<void> {
    // Llamar al backend para obtener los flags del usuario actual
    const response = await this.http.get<Record<string, boolean>>('/api/feature-flags').toPromise();
    this.flags = response ?? {};
  }
  
  isEnabled(flagId: string): boolean {
    return this.flags[flagId] ?? false;
  }
}

// Uso en componente
ngOnInit() {
  if (!this.harness.isEnabled('ff_policy_diagram_editor')) {
    this.router.navigate(['/not-available']);
  }
}
```

---

## 8. Gestión de Estado

| Gestión | Herramienta | Dónde |
|---|---|---|
| Estado de diagrama GoJS | Servicio singleton `DiagramService` (BehaviorSubject) | `policy-designer/` |
| Tareas del funcionario | Servicio `TaskService` con Observable + async pipe | `funcionario-dashboard/` |
| Auth / JWT | `AuthService` con localStorage | `core/auth/` |
| Notificaciones | `StompService` + RxJS stream | `core/websocket/` |

> **Decisión deliberada:** No se usa NgRx/Redux. El estado de la aplicación está contenido en servicios singleton con BehaviorSubjects. Esto reduce la complejidad para un equipo de tamaño pequeño-mediano.
