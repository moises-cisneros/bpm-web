# context.md — bpm-web

**Proyecto:** FlowGov — Motor de Políticas de Negocio con IA  
**Repositorio:** `bpm-web`  
**Rol:** Frontend Web SPA · Angular · Editor de Diagramas GoJS · WebSocket STOMP

---

## ¿Qué hace este repositorio?

`bpm-web` es la **aplicación web Angular** que sirve de interfaz principal para Administradores y Funcionarios de FlowGov. Es una SPA (Single Page Application) que se comunica con `bpm-backend` vía REST y WebSocket STOMP, y con `bpm-ai-service` para funcionalidades de IA.

## Vistas Principales por Rol

### Administrador

| Vista | Ruta | Descripción |
|---|---|---|
| Editor de Políticas | `/admin/policies/:id/editor` | Canvas GoJS con swimlanes, nodos, conectores, panel IA |
| Dashboard Analítico | `/admin/dashboard` | KPIs, gráficos de cuellos de botella, predicciones ML |
| Reportes NL | `/admin/reports` | Input de texto/voz + tabla de resultados |
| Departamentos | `/admin/departments` | ABM de departamentos y funcionarios |

### Funcionario

| Vista | Ruta | Descripción |
|---|---|---|
| Mis Tareas | `/funcionario` | Lista de tareas con estado; notificaciones STOMP |
| Detalle de Tarea | `/funcionario/tasks/:id` | Formulario dinámico + grabación de audio + documentos |
| Documentos | `/funcionario/documents` | Repositorio documental del trámite activo |

## Stack de Bibliotecas

| Biblioteca | Versión | Propósito |
|---|---|---|
| Angular | 17+ | Framework base (Standalone Components) |
| @stomp/rx-stomp | RxJS | Flujos reactivos de datos |
| Tailwind CSS | 3.4 | Sistema de utilidades (Sandía Estructural) |
| Angular Material | 17 | Componentes base (Botones, Tablas, Modales) |
| GoJS | 3.0 | Editor visual drag-and-drop de políticas |
| Rx-Stomp / StompJS | - | Cliente WebSocket para comunicación en tiempo real |
| AWS S3 SDK (JS) | - | Visualización directa de URLs firmadas |
| sweetalert2 | 11.x | Modales de confirmación, toasts de notificación |
| lucide-angular | latest | Iconografía consistente y semántica |

## Comunicación con Servicios

```
bpm-web
├── HTTP REST → bpm-backend (JWT Bearer)
│   ├── Auth: /api/auth/*
│   ├── Policies: /api/policies/*
│   ├── Processes: /api/processes/*
│   ├── Tasks: /api/tasks/*
│   └── Documents: /api/documents/*
│
├── WebSocket STOMP → bpm-backend
│   ├── /topic/policy/{policyId}     → Cambios de diagrama en tiempo real
│   ├── /topic/tasks/{userId}        → Nuevas tareas del funcionario
│   └── /app/diagram/{policyId}      → Enviar evento de cambio de diagrama
│
└── HTTP REST → bpm-ai-service (sin JWT, solo endpoints AI)
    ├── POST /api/ai/voice/form-fill         → Llenado de formulario por voz
    ├── POST /api/ai/diagram/execute-command → Comandos de diagrama IA
    └── POST /api/ai/reports/generate        → Generación de reporte NL
```

## Variables de Entorno

```typescript
// environment.ts
export const environment = {
  production: false,
  apiUrl: 'http://localhost:8080',
  wsUrl: 'ws://localhost:8080/ws',
  aiServiceUrl: 'http://localhost:8000',
  harnessApiKey: 'dev-harness-key'
};
```

## Restricción de Desarrollo (RNF)

**IMPORTANTE:** Para garantizar la integridad de datos en MongoDB (Schema-on-read), el equipo frontend NO debe iniciar la implementación de funcionalidades sin antes recibir o generar el documento oficial de contrato de API (`api-web.md`). Este documento basado en Swagger/OpenAPI actúa como la única barrera real de validación de datos hacia el backend.
