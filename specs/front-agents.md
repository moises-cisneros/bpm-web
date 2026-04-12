# AGENTS.md — Reglas de Comportamiento para Agentes de IA (architect-flow)

Lectura obligatoria antes de generar o modificar cualquier archivo. Para convenciones de código ver `CLAUDE.md`. Para el diseño del sistema ver `ARCHITECTURE.md`. Para decisiones visuales ver `Design.md`.

---

## 1. Stack Canónico

```
Angular 17+       Standalone Components, Signals
GoJS              Lienzo de diagramas UML
RxJS              Reactividad asíncrona
RxStomp           WebSockets (STOMP)
TypeScript        Estricto — sin `any`
```

---

## 2. Reglas Críticas de Angular

### 2.1 Standalone Components — Prohibición Absoluta de NgModules

**PROHIBIDO** crear `NgModule`. Todo componente, pipe y directiva es `standalone: true`.

```typescript
// ✅ CORRECTO
@Component({
  standalone: true,
  selector: 'app-policy-canvas',
  imports: [CommonModule, RouterModule],
  templateUrl: './policy-canvas.component.html',
})
export class PolicyCanvasComponent {}

// ❌ INCORRECTO
@NgModule({ declarations: [PolicyCanvasComponent] })
export class PolicyModule {}
```

### 2.2 Reactividad Local: Signals Obligatorio

Para estado local de un componente, usar `signal()`, `computed()` y `effect()`. Reservar RxJS para streams asíncronos (HTTP, WebSockets, eventos de GoJS).

```typescript
// ✅ CORRECTO — estado local con Signals
readonly isEditMode = signal(false);
readonly nodeCount = computed(() => this.nodes().length);

// ❌ INCORRECTO — BehaviorSubject para estado local
private isEditMode$ = new BehaviorSubject(false);
```

### 2.3 Change Detection: OnPush Siempre

Todo componente **debe** declarar `changeDetection: ChangeDetectionStrategy.OnPush`. GoJS maneja su propio ciclo de render; dejar la detección en `Default` causará renders innecesarios. Ver `ARCHITECTURE.md §1` para la integración segura con GoJS.

### 2.4 Inyección de Dependencias: `inject()` Obligatorio

Usar la función `inject()` en lugar de inyección por constructor. Es compatible con Signals y reduce boilerplate.

```typescript
// ✅ CORRECTO
export class PolicyCanvasComponent {
  private readonly diagramService = inject(DiagramService);
}

// ❌ INCORRECTO
constructor(private diagramService: DiagramService) {}
```

### 2.5 Prohibiciones Generales

- **No usar `any`**. Tipar con interfaces en `shared/models/`.
- **No usar `document.getElementById`** ni manipulación directa del DOM fuera de `AfterViewInit` + `ElementRef`. GoJS es la única excepción documentada.
- **No suscribirse manualmente** en componentes sin usar `takeUntilDestroyed()` o el pipe `async`.
- **No generar archivos de módulo** (`.module.ts`).

---

## 3. Reglas Generales de Actuación

1. **Proponer estructura antes de generar**: para features nuevas, listar archivos y esperar confirmación.
2. **No modificar `specs/`** sin instrucción explícita.
3. **No modificar `gojs-config/`** (ver `ARCHITECTURE.md §1`) sin instrucción explícita.
4. Toda nueva dependencia debe ser aprobada antes de instalarse.
