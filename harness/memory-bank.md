# memory-bank.md — bpm-web

**Repositorio:** `bpm-web`  
**Última actualización:** Junio 2026

---

## 🧠 Decisiones Arquitectónicas Registradas

### ADR-WEB-001: Standalone Components (no NgModules)

- **Decisión:** Todos los componentes se definen como Standalone Components (Angular 17+). No se usan NgModules.
- **Razón:** Los Standalone Components reducen el boilerplate, mejoran la legibilidad y están alineados con la dirección oficial del framework Angular.
- **Trade-off:** Los desarrolladores acostumbrados a NgModules necesitan adaptación.
- **Estado:** ✅ Activo

### ADR-WEB-002: Sin NgRx/Redux — Servicios singleton con BehaviorSubject

- **Decisión:** El estado de la aplicación se gestiona con servicios singleton que exponen `BehaviorSubject` y `Observable`. No se usa NgRx.
- **Razón:** El equipo es pequeño y NgRx añade complejidad significativa (acciones, reducers, efectos, selectores) que no está justificada para el tamaño del proyecto.
- **Trade-off:** Con mucho estado compartido, los servicios pueden volverse difíciles de mantener. **Mitigación:** Estado local en el componente cuando sea posible; servicios globales solo cuando el estado es genuinamente compartido.
- **Estado:** ✅ Activo

### ADR-WEB-003: Serialización GoJS ↔ API de forma explícita

- **Decisión:** No se usa el JSON serializer automático de GoJS para comunicar con el backend. Se implementa una serialización explícita bidireccional en `DiagramService`.
- **Razón:** El modelo interno de GoJS tiene muchas propiedades irrelevantes para el backend. La serialización explícita garantiza que solo se envían los datos del dominio (nodos, aristas, condiciones, permisos).
- **Estado:** ✅ Activo

### ADR-WEB-004: SweetAlert2 encapsulado en ConfirmationDialogService

- **Decisión:** Nunca llamar `Swal.fire()` directamente desde los componentes. Siempre usar `ConfirmationDialogService`.
- **Razón:** Centralizar el estilo y el comportamiento de los diálogos para garantizar consistencia (colores del tema, textos estándar de botones) y facilitar cambios futuros.
- **Estado:** ✅ Activo

### ADR-WEB-005: lucide-angular con pick() para tree-shaking

- **Decisión:** Usar `LucideAngularModule.pick({ Icon1, Icon2, ... })` en lugar de importar todos los íconos.
- **Razón:** El bundle size se reduce drásticamente. Importar todos los íconos de Lucide añade ~2MB al bundle.
- **Estado:** ✅ Activo

---

## 📚 Aprendizajes y Patrones Validados

### GoJS + Angular — Integración

- **Patrón:** Inicializar el diagrama GoJS en el método `ngAfterViewInit()` del componente, nunca en el constructor ni en `ngOnInit()`. El canvas necesita estar montado en el DOM.
- **Gotcha:** GoJS modifica el DOM directamente. No envolver el canvas en `ChangeDetectionStrategy.OnPush` sin coordinación cuidadosa.

### rx-stomp — Reconexión automática

- **Patrón:** `RxStomp` maneja la reconexión automática con el parámetro `reconnectDelay`. Suscribirse con `.watch()` que automáticamente re-suscribe al reconectarse.
- **Gotcha:** Al reconectarse, los topics se re-suscriben automáticamente. Sin embargo, los mensajes emitidos durante la desconexión se pierden. Si la consistencia es crítica, hacer una petición HTTP para resincronizar el estado al reconectarse.

### JWT Refresh Token en el Interceptor

- **Patrón:** En el `jwtInterceptor`, al recibir HTTP 401, intentar el refresh una vez. Si el refresh también falla (401), redirigir a `/login` y limpiar el storage.
- **Gotcha:** Si múltiples requests reciben 401 simultáneamente, se disparan múltiples refresh. **Solución:** Usar un `BehaviorSubject` de `isRefreshing` y un `switchMap` para cola de requests pendientes.

---

## ⚠️ Deuda Técnica y Notas Pendientes

- [ ] Implementar **Virtual Scrolling** en la lista de tareas del funcionario (si supera 200 items).
- [ ] **Lazy loading** en todos los módulos de features (ya definido en rutas, verificar implementación).
- [ ] Implementar **Service Worker** (PWA) para notificaciones push cuando la app está en background.
- [ ] **Internacionalización (i18n):** Todos los textos están hardcodeados en español. Si el proyecto requiere múltiples idiomas, implementar ngx-translate.
- [ ] Canvas GoJS: implementar **undo/redo** con la API de `UndoManager` de GoJS.
