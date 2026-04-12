# Design.md — Sistema de Diseño: The Digital Architect

Fuente de verdad para todas las decisiones visuales. Cualquier archivo que toque HTML o SCSS debe leer este documento primero. Las variables CSS definidas aquí se implementan en `styles/tokens.css`.

---

## 1. Principio Rector

Este sistema evita el "dashboard-itis" del software empresarial. La interfaz es un **espacio arquitectónico**: silencioso, autoritativo y estructuralmente sólido. La complejidad se gestiona con espacio en blanco y capas tonales, no con líneas, bordes o saturación de color.

---

## 2. Tokens de Color (`styles/tokens.css`)

```css
:root {
  --surface:                  #f9f9ff;
  --surface-container-lowest: #ffffff;
  --surface-container-low:    #f0f3ff;
  --surface-container:        #e7eeff;
  --surface-container-high:   #dee8ff;
  --surface-bright:           #f4f6ff;
  --surface-variant:          #dce3f5;
  --primary:                  #002045;
  --primary-container:        #1a365d;
  --primary-fixed:            #4a7cbf;
  --on-surface:               #1a1c22;
  --on-surface-variant:       #44474f;
  --outline-variant:          #c4c7d0;
  --secondary:                #2e6b4f;   /* Éxito */
  --on-tertiary-container:    #b56a00;   /* Advertencia */
  --error:                    #ba1a1a;   /* Peligro */
}
```

---

## 3. Regla de "No-Lines"

**PROHIBIDO** usar bordes de 1px para separar secciones de layout en cualquier componente Angular.

La separación se logra **exclusivamente** con cambios de color de fondo (`background-color`).

```scss
// ✅ CORRECTO — separación tonal
.sidebar  { background: var(--surface-container-low); }
.main     { background: var(--surface); }

// ❌ INCORRECTO — línea explícita
.sidebar  { border-right: 1px solid #e0e0e0; }
```

**Única excepción (accesibilidad)**: `outline` con `var(--outline-variant)` al 15% de opacidad. Nunca `border` al 100%.

---

## 4. Jerarquía de Superficies

Aplicar siempre este orden. Una capa hija nunca usa el mismo token que su padre.

| Contexto | Token |
|---|---|
| Fondo raíz de la app | `--surface` |
| Sidebar / nav secundaria | `--surface-container-low` |
| Área de trabajo primaria | `--surface-container` |
| Cards / objetos accionables | `--surface-container-lowest` |

---

## 5. Glassmorphism

Para elementos flotantes (sidebar, barra de prompt IA):

```scss
.glass-panel {
  background: color-mix(in srgb, var(--surface-variant) 80%, transparent);
  backdrop-filter: blur(24px);
}
```

---

## 6. Tipografía

- **Display / Títulos (Manrope)**: todo texto ≥ 18px. `letter-spacing: -0.02em`.
- **UI / Cuerpo (Inter)**: tablas, formularios, etiquetas. Alta legibilidad en datos densos.
- **Etiquetas de datos**: Inter, 0.75rem, `text-transform: uppercase`, `letter-spacing: 0.05em`.

Cargar ambas fuentes en `index.html` via Google Fonts o `@font-face` local.

---

## 7. Sombras

**PROHIBIDO** sombras con negro puro. Siempre teñidas con `--on-surface`.

```scss
// Sombra ambient estándar (cards, paneles)
box-shadow: 0 4px 20px color-mix(in srgb, var(--on-surface) 8%, transparent);

// Sombra flotante (modales, dropdowns)
box-shadow: 0 8px 32px color-mix(in srgb, var(--on-surface) 12%, transparent);
```

---

## 8. Componentes

### Botones

- **Primario**: gradiente `linear-gradient(135deg, var(--primary), var(--primary-container))`. `border-radius: 8px`.
- **Secundario (Ghost)**: sin fondo, texto `--primary`. Outline solo en hover.
- **Terciario**: texto `--on-surface-variant`, sin contenedor. Para acciones de baja prioridad.

### Cards

- Sin bordes. Fondo `--surface-container-lowest`. Padding interno: `24px`.
- Hover: fondo transiciona a `--surface-bright` + incremento de sombra ambient.

### Inputs

- Fondo: `--surface-container-high`. Sin borde visible en reposo.
- Focus: `box-shadow` de 2px con `--primary-fixed`. No cambio de borde.

### Tablas y Listas

- Sin líneas divisorias (`border`, `divide`).
- Separación con alternancia de filas: par → `--surface-container-lowest`, impar → `--surface-container-low`.
- Estado en filas: borde izquierdo de 4px con color funcional (`--secondary`, `--error`). Nunca fondo completo.

### Lienzo GoJS

- Fondo del canvas: `--surface`.
- Swimlanes (calles): alternancia tonal entre `--surface-container` y `--surface-container-low`. Sin bordes entre calles.
- Nodos de actividad: fondo `--surface-container-lowest`, sombra ambient estándar.
- Nodo de decisión (rombo): acento con `--on-tertiary-container` en el borde izquierdo o icono.
- Conexiones (aristas): color `--outline-variant` al 60%. Sin flechas de colores saturados.

---

## 9. Do's and Don'ts

**DO**

- Usar `--surface-*` tokens para toda jerarquía de profundidad.
- Usar Manrope para cualquier título ≥ 18px.
- Usar espacio en blanco como elemento estructural antes de agregar un borde.

**DON'T**

- No usar negro puro (`#000000`) en sombras.
- No usar fondos de alta saturación para estados funcionales.
- No hardcodear valores hexadecimales en componentes; usar siempre tokens de `tokens.css`.
