---
name: mio-design-system
description: Sistema de diseño oficial de MIO («Comercio Visual», Propuesta A). Úsese antes de diseñar, editar o auditar cualquier vista pública o privada de MIO en Angular para respetar tokens, tipografías, jerarquía, criterios responsive y patrones prohibidos.
---

# MIO Design System («Comercio Visual»)

Fuente de verdad del sistema visual de **MIO**, basado en la **Propuesta A — Comercio Visual** aprobada en UX/UI 04B.1 y documentado en [`DESIGN.md`](../../DESIGN.md) y [`frontend/src/styles.css`](../../frontend/src/styles.css).

## 1. Principios de marca

- **Comercio real en Honduras:** cercanía humana, claridad de precios en lempiras (`L`) y transparencia de trato directo (`MIO no procesa pagos ni custodia dinero`).
- **Punto rojo LIVE exclusivo:** `--live` (`#D12D24`) se usa únicamente para transmisiones activas, Cabina Live y ensayos LIVE controlados; nunca como adorno.
- **Honestidad funcional:** nunca inventar estadísticas, testimonios, clientes ni automatizaciones inexistentes; marcar claramente demostraciones ilustrativas y funciones experimentales.

## 2. Tokens y tipografía

- **Paleta pública:** `--canvas-public: #f5f2eb` (papel hueso), `--paper: #fcfaf5`, `--brand: #0a3d2e` (bosque), `--brand-hover: #07281e`, `--terracotta: #b8532f`, `--rule: #ded8cc`, `--ink: #141816`, `--muted: #434a46`.
- **Paleta operativa privada:** `--canvas: #f4f5f3`, `--surface: #ffffff`, `--surface-subtle: #eff2f0`, `--border: #d5ddd9`.
- **Tipografías:**
  - `--font-display`: `'Newsreader', Georgia, serif` (con tamaño óptico `opsz 6..72`, pesos `400`/`500` y cursiva editorial). Reservada para titulares editoriales de la experiencia comercial pública (`/bienvenida`, `/login`, `/cliente/inicio`, nombre de tienda y sección principal de vitrina), nunca en columnas de footer, tablas o controles operativos.
  - `--font-sans`: `'DM Sans', sans-serif` para cuerpo, navegación, encabezados UI y toda interfaz operativa.
  - `--font-mono`: `'IBM Plex Mono', monospace` (`tabular-nums`) para códigos SKU, montos `L` y folios.

## 3. Reglas por superficie

1. **Pública comercial (`/bienvenida`):** diseño mobile-first, hero fotográfico a sangre completa, composición asimétrica, listas con filetes `1px`, demostración interactiva de vitrina y cierre oscuro `#07281E`.
2. **Compra (`/cliente/*`, `/catalogo/*`):** prioridad a fotografía de pieza, código único, precio y estado (`Disponible`, `Apartado`, `Vendido`).
3. **Centro de ayuda (`/ayuda/*`):** buscador central, categorías claras, sin espacios vacíos para funciones futuras.
4. **Panel vendedor (`/dashboard`, `/live-activo`, `/pedidos`, `/productos`, `/clientes`, `/resumen`):** densidad operativa limpia con bordes `1px`; no trasladar titulares serif ni estética de landing editorial a tablas o formularios administrativos.

## 4. Criterios responsive y accesibilidad

- Validar siempre `360px`, `390px`, `430px`, `768px`, `1024px`, `1440px` y `1920px` sin desbordamiento horizontal.
- Controles táctiles mínimos de `44×44 px` (incluyendo `.brand`, botones de cierre de modales, pestañas, `Mostrar` contraseña, legales y `404`), contraste WCAG 2.2 AA (`≥ 4.5:1` texto normal), `:focus-visible` nítido (`.skip-link` visible por encima de banners fijos) y soporte a `prefers-reduced-motion: reduce`.
- No cargar diferidamente la imagen principal del hero (`fetchpriority="high"` + dimensiones explícitas).

## 5. Patrones prohibidos (anti-slop)

- Etiquetas en mayúsculas (`eyebrow`/`kicker`) encima de cada título.
- Píldoras decorativas sobre el `H1` o badges sin función.
- Rejillas repetitivas de tarjetas idénticas o tablas administrativas en el hero.
- Textos secundarios grises de bajo contraste o párrafos extensos tipo manual.
- Degradados y glassmorphism sin justificación funcional.
