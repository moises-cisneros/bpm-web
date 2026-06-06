# SKILL.md — design-audit (bpm-web)

## ¿Qué hace esta Skill?

`design-audit` es una skill de validación que revisa los componentes Angular de `bpm-web` para garantizar coherencia visual, adherencia al sistema de tokens CSS, uso correcto de bibliotecas (SweetAlert2, lucide-angular, GoJS) y accesibilidad básica.

## Cuándo Iterar

Ejecutar esta skill cuando:

- Se crea o modifica un componente Angular.
- Se agrega una nueva vista o ruta.
- Se hace una revisión de PR con cambios en templates HTML/SCSS.
- Se detectan regresiones visuales en staging.

---

## Checklist de Auditoría UI

### ✅ Tokens CSS

- [ ] Todos los colores usados son tokens CSS (`var(--bg-surface)`, `var(--text-primary)`, etc.). No hay valores hex hardcodeados.
- [ ] Los fondos usan `var(--bg-canvas)` o `var(--bg-surface)` según el contexto.
- [ ] Los estados semánticos usan `var(--status-active)`, `var(--status-done)`, `var(--status-pending)`, `var(--status-blocked)`.

### ✅ Tipografía

- [ ] No hay `font-family` definida en SCSS de componentes; solo en `:root` en `_variables.scss`.
- [ ] Los tamaños de fuente usan tokens (`var(--font-size-sm)`, etc.) o rem.

### ✅ Iconografía (lucide-angular)

- [ ] Todos los íconos son de `lucide-angular`. No hay emojis usados como íconos funcionales.
- [ ] Los íconos están registrados en `app.config.ts` con `pick()`.

### ✅ SweetAlert2

- [ ] No hay llamadas directas a `Swal.fire()` en los componentes; todo pasa por `ConfirmationDialogService`.
- [ ] Los modales usan los colores del tema (`background: 'var(--bg-surface)'`, `color: 'var(--text-primary)'`).

### ✅ Accesibilidad Básica

- [ ] Todos los `<button>` tienen texto descriptivo o `aria-label`.
- [ ] Los inputs del formulario dinámico tienen `<label>` asociado con `for`/`id`.
- [ ] El contraste de color cumple mínimo 4.5:1 (verificar con tokens del sistema).

### ✅ Animaciones

- [ ] Las transiciones CSS tienen duración máxima de 300ms.
- [ ] Las animaciones de entrada de cards usan la clase `.card-enter` definida en `_components.scss`.

### ✅ Responsive

- [ ] Los componentes son utilizables en viewport mínimo de 1024px (desktop).
- [ ] En mobile (<768px), los componentes con estado read-only degradan graciosamente.

---

## Cómo Usar la Skill con Copilot

```
@design-audit Audita el componente task-card.component.ts y su SCSS.
Verifica: tokens CSS, iconografía, accesibilidad y animaciones.
Reporta hallazgos con nivel de severidad (CRÍTICO, MAYOR, MENOR).
```

## Scripts de Validación

Ver `/scripts/`:

- `check-css-tokens.sh`: Busca valores hex hardcodeados en archivos SCSS de componentes.
- `check-swal-usage.sh`: Verifica que no haya llamadas directas a `Swal.fire()` fuera del service.
