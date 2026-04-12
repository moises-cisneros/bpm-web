# CLAUDE.md — Convenciones del Proyecto (architect-flow)

> **Para cualquier decisión visual, leer obligatoriamente `specs/Design.md` antes de escribir HTML o CSS.** Para reglas de comportamiento del agente ver `AGENTS.md`. Para el diseño técnico ver `ARCHITECTURE.md`.

---

## 1. Estructura de Carpetas

```
src/
├── app/
│   ├── core/                        # Servicios singleton, guards, interceptors
│   │   ├── auth/
│   │   │   ├── auth.service.ts
│   │   │   └── auth.guard.ts
│   │   ├── stomp/
│   │   │   └── stomp.service.ts     # Wrapper de RxStomp — ver ARCHITECTURE.md §2
│   │   └── api/
│   │       └── api.service.ts       # HttpClient centralizado
│   ├── shared/
│   │   ├── models/                  # Interfaces TypeScript (Policy, Node, TaskRecord…)
│   │   ├── components/              # Componentes UI reutilizables (botones, cards, inputs)
│   │   └── pipes/
│   ├── features/
│   │   ├── policy-designer/         # Lienzo GoJS + Chat IA
│   │   │   ├── policy-designer.component.ts
│   │   │   ├── canvas/
│   │   │   │   ├── canvas.component.ts
│   │   │   │   └── gojs-config/     # Plantillas y estilos de GoJS — NO tocar sin permiso
│   │   │   │       ├── node-templates.ts
│   │   │   │       ├── swimlane-layout.ts
│   │   │   │       └── diagram-factory.ts
│   │   │   └── ai-chat/
│   │   │       └── ai-chat.component.ts
│   │   ├── dashboard/
│   │   │   └── dashboard.component.ts
│   │   └── auth/
│   │       └── login.component.ts
│   ├── app.routes.ts                # Rutas con lazy loading por feature
│   └── app.config.ts                # provideRouter, provideHttpClient, provideAnimations
├── styles/
│   └── tokens.css                   # Variables CSS del Design System (ver Design.md)
└── environments/
```

---

## 2. Convenciones de Nombrado

| Elemento           | Convención             | Ejemplo                        |
| ------------------ | ---------------------- | ------------------------------ |
| Componentes        | PascalCase + sufijo    | `PolicyDesignerComponent`      |
| Servicios          | PascalCase + sufijo    | `DiagramSyncService`           |
| Interfaces/Modelos | PascalCase             | `PolicyNode`, `TaskRecord`     |
| Archivos           | kebab-case             | `policy-designer.component.ts` |
| Signals            | camelCase, sin `$`     | `isEditMode`, `currentPolicy`  |
| Observables RxJS   | camelCase + sufijo `$` | `diagramUpdate$`, `messages$`  |

---

## 3. Lazy Loading Obligatorio por Feature

Cada feature se carga de forma diferida. Nunca importar un componente de `features/` directamente en `app.config.ts`.

```typescript
// app.routes.ts
export const routes: Routes = [
  {
    path: "designer/:id",
    loadComponent: () => import("./features/policy-designer/policy-designer.component").then((m) => m.PolicyDesignerComponent),
  },
  {
    path: "dashboard",
    loadComponent: () => import("./features/dashboard/dashboard.component").then((m) => m.DashboardComponent),
  },
];
```

---

## 4. Reglas de Estilos

- Variables CSS centralizadas en `styles/tokens.css`. **PROHIBIDO** hardcodear colores o sombras en componentes.
- Cada componente tiene su propio archivo `.scss` con `encapsulation: ViewEncapsulation.Emulated` (default).
- Para decisiones de color, tipografía, sombras y espaciado: consultar `Design.md`.
- **Prohibido** usar librerías de componentes externas (Angular Material, PrimeNG) sin aprobación.

---

## 5. Checklist Pre-commit

- [ ] ¿Algún archivo `.module.ts` fue creado? → Eliminar, convertir a Standalone.
- [ ] ¿Algún componente usa `ChangeDetectionStrategy.Default`? → Cambiar a `OnPush`.
- [ ] ¿Algún componente usa `constructor()` para inyección? → Reemplazar con `inject()`.
- [ ] ¿Alguna suscripción RxJS no usa `takeUntilDestroyed()`? → Agregar.
- [ ] ¿Algún valor de color está hardcodeado en HTML/SCSS? → Usar variable de `tokens.css`.
- [ ] ¿Algún componente analítico (gráfico, tarjeta KPI) no es Standalone con `OnPush`? → Refactorizar. Los datos deben entrar como `input()` Signal; el componente no inyecta `KpiService` directamente.
- [ ] ¿Algún color de gráfico o barra está hardcodeado? → Reemplazar con tokens de `styles/tokens.css`. Ver `Design.md §3` (regla No-Lines: separación solo por `background-color`, sin bordes entre filas de datos).
