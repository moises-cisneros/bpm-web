# design.md — bpm-web (Angular)

**Repositorio:** `bpm-web`  
**Guía de UI/UX para FlowGov Web**  
**Versión:** 2.0

---

## 1. Sistema de Diseño: Tokens de Color

Basado en la guía de diseño del sistema FlowGov (`guide-design.md`), implementado como CSS Custom Properties en `styles/_variables.scss`.

### 1.1 Tokens CSS

```scss
// _variables.scss

/* ============================
   Light Theme (Default)
   ============================ */
:root,
[data-theme="light"] {
  // Base & Canvas
  --bg-canvas:       #F8F9FA;   // Fondo del canvas infinito GoJS
  --bg-surface:      #FFFFFF;   // Cards, paneles, sidebars
  --grid-line:       #E2E8F0;   // Líneas de fondo del canvas
  --text-primary:    #1E293B;   // Títulos, labels de nodos, texto principal
  --text-muted:      #64748B;   // Subtítulos, timestamps, texto desactivado
  --border-element:  #CBD5E1;   // Bordes de nodos e inputs
  
  // Interactive
  --primary-main:    #1A73E8;   // Acciones primarias, selección de elementos
  --accent-flow:     #FF6C37;   // Conectores activos, path de ejecución
  --node-hover:      #F1F5F9;   // Hover sobre nodo o item de lista
  
  // Node Categories
  --status-trigger:  #137333;   // Nodo Inicio, webhooks
  --status-action:   #1A73E8;   // Nodo Acción, formularios
  --status-logic:    #B06000;   // Nodo Decisión, condicionales
  --status-error:    #C5221F;   // Error, fin de flujo fallido
  
  // Semantic
  --status-pending:  #94A3B8;
  --status-active:   #1A73E8;
  --status-done:     #137333;
  --status-blocked:  #C5221F;
}

/* ============================
   Dark Theme
   ============================ */
[data-theme="dark"] {
  --bg-canvas:       #0F172A;
  --bg-surface:      #1E293B;
  --grid-line:       #334155;
  --text-primary:    #F8F9FA;
  --text-muted:      #94A3B8;
  --border-element:  #475569;
  
  --primary-main:    #38BDF8;
  --accent-flow:     #FF8454;
  --node-hover:      #334155;
  
  --status-trigger:  #4ADE80;
  --status-action:   #60A5FA;
  --status-logic:    #FBBF24;
  --status-error:    #F87171;
  
  --status-pending:  #475569;
  --status-active:   #38BDF8;
  --status-done:     #4ADE80;
  --status-blocked:  #F87171;
}
```

### 1.2 Tipografía

```scss
// Importar desde Google Fonts en index.html o styles.scss
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');

:root {
  --font-family-base:   'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
  --font-size-xs:       0.75rem;   // 12px
  --font-size-sm:       0.875rem;  // 14px
  --font-size-base:     1rem;      // 16px
  --font-size-lg:       1.125rem;  // 18px
  --font-size-xl:       1.25rem;   // 20px
  --font-size-2xl:      1.5rem;    // 24px
  --font-weight-normal: 400;
  --font-weight-medium: 500;
  --font-weight-semi:   600;
  --font-weight-bold:   700;
  --line-height-base:   1.5;
}
```

### 1.3 Espaciado y Radios

```scss
:root {
  --space-1:  0.25rem;  // 4px
  --space-2:  0.5rem;   // 8px
  --space-3:  0.75rem;  // 12px
  --space-4:  1rem;     // 16px
  --space-6:  1.5rem;   // 24px
  --space-8:  2rem;     // 32px
  --space-12: 3rem;     // 48px
  
  --radius-sm:  4px;
  --radius-md:  8px;
  --radius-lg:  12px;
  --radius-xl:  16px;
  --radius-full: 9999px;
  
  --shadow-sm:  0 1px 3px rgba(0,0,0,0.08);
  --shadow-md:  0 4px 12px rgba(0,0,0,0.10);
  --shadow-lg:  0 8px 24px rgba(0,0,0,0.12);
}
```

---

## 2. Componentes UI — Patrones Visuales

### 2.1 Nodos del Diagrama (GoJS)

Siguiendo la guía de diseño: **borde izquierdo sólido de 4px** para categorizar el tipo de nodo, sin saturar el fondo completo.

```scss
// _gojs-overrides.scss

// Nodo ACTION — Azul
.go-node-action {
  background: var(--bg-surface);
  border: 1px solid var(--border-element);
  border-left: 4px solid var(--status-action);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-sm);
  
  &:hover { box-shadow: var(--shadow-md); }
  &.go-selected { border-color: var(--primary-main); }
}

// Nodo DECISION — Naranja/Amber
.go-node-decision {
  border-left-color: var(--status-logic);
}

// Nodo START — Verde
.go-node-start {
  border-left-color: var(--status-trigger);
}

// Conector activo (accent-flow)
.go-link-active {
  stroke: var(--accent-flow);
  stroke-width: 2px;
}
```

### 2.2 Tarjetas de Tarea (Funcionario Dashboard)

```scss
.task-card {
  background: var(--bg-surface);
  border: 1px solid var(--border-element);
  border-left: 4px solid transparent;
  border-radius: var(--radius-lg);
  padding: var(--space-4);
  box-shadow: var(--shadow-sm);
  transition: transform 0.15s ease, box-shadow 0.15s ease;
  
  &:hover {
    transform: translateY(-2px);
    box-shadow: var(--shadow-md);
  }
  
  &.status-pending  { border-left-color: var(--status-pending); }
  &.status-active   { border-left-color: var(--status-active); }
  &.status-done     { border-left-color: var(--status-done); }
  &.status-blocked  { border-left-color: var(--status-blocked); }
}
```

### 2.3 Formulario Dinámico (Renderer)

El componente `DynamicFormComponent` recibe un `FormSchema` del backend y renderiza campos dinámicamente:

| Tipo de Campo | Componente Angular | Icono (lucide-angular) |
|---|---|---|
| `TEXT` | `<input type="text">` | `lucide-type` |
| `NUMBER` | `<input type="number">` | `lucide-hash` |
| `DATE` | `<input type="date">` | `lucide-calendar` |
| `BOOLEAN` | `<input type="checkbox">` | `lucide-check-square` |
| `SELECT` | `<select>` | `lucide-chevron-down` |
| `IMAGE` | `<app-file-upload accept="image/*">` | `lucide-image` |
| `SIGNATURE` | Canvas HTML5 touch/mouse | `lucide-pen-tool` |

### 2.4 Alertas y Confirmaciones (SweetAlert2)

```typescript
// confirmation-dialog.service.ts — Wrapper de SweetAlert2

// Confirmación de acción destructiva
async confirmDelete(entityName: string): Promise<boolean> {
  const result = await Swal.fire({
    title: `¿Eliminar ${entityName}?`,
    text: 'Esta acción no se puede deshacer.',
    icon: 'warning',
    iconColor: 'var(--status-error)',
    showCancelButton: true,
    confirmButtonText: 'Sí, eliminar',
    cancelButtonText: 'Cancelar',
    confirmButtonColor: 'var(--status-error)',
    cancelButtonColor: 'var(--text-muted)',
    background: 'var(--bg-surface)',
    color: 'var(--text-primary)'
  });
  return result.isConfirmed;
}

// Notificación tipo toast
showToast(message: string, type: 'success' | 'error' | 'info' | 'warning') {
  Swal.fire({
    title: message,
    icon: type,
    toast: true,
    position: 'top-end',
    timer: 4000,
    timerProgressBar: true,
    showConfirmButton: false,
    background: 'var(--bg-surface)',
    color: 'var(--text-primary)'
  });
}
```

### 2.5 Ciclo de Vida de Usuarios y Reasignación de Tareas

**Badges de Estado de Usuario:**

- **Activo:** Badge color verde (`status-done` o similar).
- **Inactivo (Soft-Deleted):** Badge color gris o rojo atenuado (`text-muted` o `status-error`), para dejar en claro visualmente que la cuenta no tiene acceso pero conserva historial.

**UI de Reasignación Masiva (Modales):**

- Cuando se realiza un Soft-Delete y el usuario tiene tareas, el sistema debe abrir inmediatamente un **Modal de Reasignación** que impida avanzar hasta decidir qué hacer con los trámites en curso.
- Mostrar una lista de "Sustitutos" filtrados automáticamente por el mismo departamento del usuario saliente, renderizando su avatar y carga actual de trabajo para tomar decisiones informadas.

### 2.6 Visión 360 del Cliente (Master-Detail)

- **Master-Detail Table:** Implementar una tabla maestra de clientes donde cada fila representa a un usuario registrado. Al expandir la fila (botón de chevron), se despliega una sub-tabla anidada.
- **Trámites Activos e Históricos:** La sub-tabla debe listar el identificador del trámite, su estado semántico (`PENDING`, `IN_PROGRESS`, `COMPLETED`) y la fecha de finalización esperada SLA (`expected_end_date`).
- **Estilos y Performance:** Utilizar `var(--bg-surface)` para las filas maestras y `var(--bg-canvas)` para el área expandida del detalle. Aprovechar el patrón Extended Reference para optimizar la carga en tiempo real.

### 2.7 Repositorio Documental AWS S3 (Activity Panel)

- **Panel Integration:** El S3 repository view se integra como un drawer lateral colapsable dentro del `Activity Panel`.
- **File List Visualization:** Mostrar como lista/grid de tarjetas con iconos según el `mime_type` (PDF, Image, Word). Debe indicar el nombre, upload timestamp (`text-muted`) y permisos de lectura/escritura (e.g. borde `primary-main`).
- **Audit Trail View:** Al hacer clic en la información del documento, se debe abrir un modal o rotar la tarjeta para mostrar los logs de auditoría inmutables (`document_audit_logs`).

### 2.8 Edición Colaborativa Etherpad (iframe)

- **Seamless iframe Embedding:** El componente Etherpad debe cargarse dentro de un `iframe` que ocupe el 100% del contenedor para evitar scrollbars dobles.
- **Branding y Skinning:** Configurar el skin para hacer match con el tema activo (Light o Dark). Ocultar el chrome exterior nativo de Etherpad.
- **Presence Indicators:** Mostrar burbujas de avatares de los usuarios conectados a la sesión de edición usando el color `status-action`.
- **Loading State:** Mostrar skeleton loaders o un spinner (con color `accent-flow`) mientras el backend aprovisiona la sesión.

---

## 3. Layout General de la Aplicación

```
┌─────────────────────────────────────────────────────────────┐
│  [Logo FlowGov]    Navbar Top                 [User Avatar] │
├──────────┬──────────────────────────────────────────────────┤
│          │                                                   │
│  Sidebar │   Main Content Area                               │
│  Nav     │   (Diagram Canvas | Dashboard | Task List)        │
│          │                                                   │
│  [Íconos │                                                   │
│  Lucide] │                                                   │
│          │                                                   │
└──────────┴──────────────────────────────────────────────────┘
```

### Sidebar (Icónica con Lucide)

| Ruta | Icono Lucide | Rol |
|---|---|---|
| `/admin/policies` | `lucide-git-branch` | Administrador |
| `/admin/dashboard` | `lucide-bar-chart-2` | Administrador |
| `/admin/departments` | `lucide-building-2` | Administrador |
| `/admin/reports` | `lucide-file-text` | Administrador |
| `/funcionario` | `lucide-clipboard-list` | Funcionario |
| `/funcionario/documents` | `lucide-folder` | Funcionario |

---

## 4. Guía de Iconografía — lucide-angular

Lucide es la librería de iconos principal. Usar siempre los iconos semánticos correctos:

```typescript
// app.config.ts — registrar iconos necesarios
import { LucideAngularModule, GitBranch, BarChart2, Building2, ClipboardList, Folder, Plus, Trash2, Edit, Check, X, AlertTriangle, Mic, Send } from 'lucide-angular';

imports: [
  LucideAngularModule.pick({ 
    GitBranch, BarChart2, Building2, ClipboardList, 
    Folder, Plus, Trash2, Edit, Check, X, 
    AlertTriangle, Mic, Send 
  })
]
```

```html
<!-- Uso en template -->
<lucide-icon name="git-branch" [size]="20" color="var(--text-primary)"></lucide-icon>
<lucide-icon name="mic" [size]="18" color="var(--accent-flow)"></lucide-icon>
```

---

## 5. Micro-Animaciones y Transiciones

```scss
// Transiciones globales
* {
  transition-property: color, background-color, border-color, box-shadow, transform, opacity;
  transition-duration: 150ms;
  transition-timing-function: ease-in-out;
}

// Animación de entrada de cards
@keyframes slide-in-up {
  from {
    opacity: 0;
    transform: translateY(12px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.card-enter {
  animation: slide-in-up 0.25s ease-out forwards;
}

// Pulso para nodo activo en el diagrama
@keyframes node-active-pulse {
  0%, 100% { box-shadow: 0 0 0 0 rgba(26, 115, 232, 0.4); }
  50%       { box-shadow: 0 0 0 8px rgba(26, 115, 232, 0); }
}

.node-active {
  animation: node-active-pulse 2s infinite;
}
```

---

## 6. Responsive Design

| Breakpoint | Tamaño | Comportamiento |
|---|---|---|
| Mobile | < 768px | Sidebar colapsada (solo iconos); canvas GoJS en modo read-only |
| Tablet | 768px–1024px | Sidebar colapsada por defecto; panel lateral como drawer |
| Desktop | > 1024px | Sidebar expandida; layout completo de 2 columnas |

> **Nota:** El editor de diagramas GoJS está optimizado para desktop. En móvil se muestra en modo solo lectura; la edición se realiza exclusivamente desde desktop.
