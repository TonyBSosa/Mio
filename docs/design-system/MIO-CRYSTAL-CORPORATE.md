# MIO Crystal Corporate — Sistema de Diseño (Piloto 01)

> **Estado:** Estándar provisional validado en prueba piloto sobre **Mi tienda** (`/dashboard`), **Pedidos y apartados** (`/pedidos`) y **Resumen — Reportes y cierres** (`/resumen`).  
> **Alcance:** Limitado a las tres pantallas piloto mediante la clase raíz `.cc-pilot` y componentes compartidos en `frontend/src/app/shared/crystal-corporate/`. No aplicar globalmente sin aprobación posterior.

---

## 1. Selección tipográfica

### Evaluación comparativa
Se evaluaron cinco familias tipográficas con contenido real de MIO (`L 1,800.00`, `Pedidos y apartados`, `Reportes y cierres`, `Bladimir Madrid`):

| Familia | Evaluación con contenido real de MIO | Decisión |
|---|---|---|
| **Source Sans 3** | Proporciones humanistas abiertas, excelente legibilidad en 12–14 px, pesos 400–600 sobrios y `tabular-nums` nítido para `L 1,800.00` sin rigidez geométrica. | **Seleccionada** |
| Inter | Muy limpia, ligeramente más tecnológica/neutra; excelente respaldo en la pila de fuentes. | Fallback |
| Roboto | Muy legible pero ligeramente mecánica en 14 px. | Fallback |
| Geist | Orientada a entornos de desarrollo; estética demasiado geométrica para banca/comercio. | Descartada |
| DM Sans (previa) | Trazos geométricos amplios y aspecto informal/startup. | Reemplazada en piloto |

**Pila tipográfica oficial:**
```css
--cc-font-sans: 'Source Sans 3', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
```

### Escala y reglas
| Elemento | Tamaño | Peso | Notas |
|---|---:|---:|---|
| Título de página | 24–26 px | 600 | Sin subtítulos repetitivos |
| Título de sección | 16–18 px | 500–600 | Sin mayúsculas decorativas |
| Título de tarjeta | 14–15 px | 500 | Sobrio |
| Indicadores financieros | 24–26 px | 600 | `font-variant-numeric: tabular-nums` sin monoespaciada |
| Texto general / navegación | 14 px | 400–500 | Interlineado `1.5` |
| Botones | 13–14 px | 500 | — |
| Información secundaria | 12–13 px | 400 | Color `--cc-muted` |

---

## 2. Identidad visual y color

- **Fondo general:** `#f6f8f7` (baja saturación, sin degradados llamativos).
- **Superficies:** `#ffffff` con borde fino `1px solid #e1e8e4`, radios moderados (`8px`, `12px`, `14px`) y sombra mínima (`0 1px 2px rgba(17, 28, 24, 0.04)`).
- **Crystal refinado:** reservado exclusivamente para capas flotantes, popovers (`cc-info-tip`) y paneles laterales (`cc-drawer`) mediante `rgba(255, 255, 255, 0.88–0.96)` y `backdrop-filter: blur(14–18px)`.
- **Verde institucional MIO:** `#0c4b37` (acento primario) y `#16875c` (acento de iconos y barras de progreso), usado como acento visual y nunca como fondo dominante de tarjetas financieras.

---

## 3. Iconografía (`cc-icon`)

Inspirada en la sobriedad corporativa de banca digital:
- Trazos lineales finos (`stroke-width: 1.6`), `stroke-linecap: round`, `stroke-linejoin: round`.
- Predominio de gris neutro (`#64756e`) con acentos discretos en verde (`#16875c`).
- Prohibido: círculos verdes detrás de todos los iconos, emojis decorativos e ilustraciones 3D.

---

## 4. Divulgación progresiva y componentes reutilizables

Ubicación: `frontend/src/app/shared/crystal-corporate/`

1. **`crystal-corporate-tokens.css`**: Tokens `.cc-pilot`, `.cc-card`, `.cc-kpi-card` (compactas de 88–112 px), `.cc-crystal-float`.
2. **`cc-icon.ts` (`<cc-icon>`)**: Iconos SVG reutilizables bitono (`wallet`, `package`, `live`, `chart`, `filter`, `info`, `chevron-down`, `arrow-right`, `clock`, `check`, `alert`, `close`, `sliders`, `download`).
3. **`cc-info-tip.ts` (`<cc-info-tip>`)**: Popover accesible por clic, teclado (`Escape`) y toque para definiciones operativas (criterio de Honduras, definición de pedidos completos, base independiente de reservas).
4. **`cc-drawer.ts` (`<cc-drawer>`)**: Panel lateral Crystal en escritorio y *bottom sheet* en móvil (`<= 640px`) para consultar detalles sin abandonar la pantalla.
5. **`cc-expandable.ts` (`<cc-expandable>`)**: Sección expandible (`Ver desglose` / `Ocultar desglose`) para métricas secundarias y gráficas.

---

## 5. UX Writing aplicado

- *«Radiografía operativa»* → **Estado de pedidos**
- *«¿Cuánto he vendido y cobrado?»* → **Balance de ventas**
- *«¿Dónde están tus pedidos ahora mismo?»* → **Estado de entregas**
- *«Histórico de eventos Live»* → **Historial de Lives**
- *«Lean Canvas provisional»* → retirado de la vista comercial visible; su definición operativa (*pagados y entregados*) se conserva en `<cc-info-tip>`.
