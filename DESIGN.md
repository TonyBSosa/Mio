# MIO — Sistema de Diseño («Comercio Visual»)

Documento vivo de referencia visual y técnica para **MIO** (rama `antigravity/ux-ui-04`).  
Fuente de verdad única de tokens: [`frontend/src/styles.css`](frontend/src/styles.css) dentro de `@layer tokens`.  
Prototipo de referencia visual aprobado: **Propuesta A — Comercio Visual** (`propuesta-a.html`).

---

## 1. Dirección artística aprobada («Comercio Visual»)

MIO proyecta cercanía con comerciantes reales de Honduras y rigor comercial moderno, evitando la estética genérica de plantillas SaaS o interfaces generadas por IA:

1. **Fotografía editorial protagonista:** imágenes cálidas, naturales y de gran formato que muestran comercio real sin poses artificiales.
2. **Composición asimétrica y ritmo visual:** alternancia intencional entre hero a sangre completa, listas editoriales con filetes (`1px solid var(--rule)`), demostraciones interactivas y cierres oscuros (`#07281E`).
3. **Reserva del punto rojo LIVE:** el carmesí `#D12D24` y su indicador circular se usan exclusivamente para señalar transmisión en vivo o ensayos LIVE.
4. **Honestidad comercial:** demostraciones siempre identificadas como datos ilustrativos; MIO no procesa pagos ni custodia dinero; funciones experimentales claramente etiquetadas.

---

## 2. Tokens de color (WCAG 2.2 AA/AAA)

| Token | Valor | Uso |
|---|---|---|
| `--canvas-public` | `#F5F2EB` | Papel hueso para superficies públicas comerciales |
| `--paper` | `#FCFAF5` | Superficie secundaria cálida (sección vitrina) |
| `--canvas` | `#F4F5F3` | Fondo operativo privado |
| `--surface` | `#FFFFFF` | Contenedores interactivos, formularios y tablas |
| `--brand` | `#0A3D2E` | Bosque MIO: acciones primarias y marca |
| `--brand-hover` | `#07281E` | Bosque profundo: hover, cierre comercial y menú móvil editorial |
| `--terracotta` | `#B8532F` | Acento cálido para estados de apartado en demostración |
| `--ink` | `#141816` | Tinta principal (contraste > 15:1 sobre blanco/hueso) |
| `--muted` | `#434A46` | Texto secundario legible (contraste ≥ 7:1; prohibido gris lavado) |
| `--rule` | `#DED8CC` | Líneas editoriales `1px` |
| `--live` | `#D12D24` | Exclusivo para LIVE activo y Cabina |

---

## 3. Tipografía y escala

- **Display editorial (`--font-display`):** `'Newsreader', Georgia, serif` (con tamaño óptico `opsz 6..72`, pesos `400`/`500` y énfasis `<em>` en cursiva). Reservada para titulares editoriales de la experiencia comercial pública (`/bienvenida`, `/login`, `/cliente/inicio`), nunca en encabezados de columnas de footer, tablas o controles operativos.
- **UI y cuerpo (`--font-sans`):** `'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif` (pesos `400`, `500`, `600`, `700`).
- **Monoespaciada (`--font-mono`):** `'IBM Plex Mono', monospace` con `font-variant-numeric: tabular-nums` para códigos de pieza (`EJ-001`), precios en lempiras (`L 350.00`) y folios.

---

## 4. Diferenciación por experiencia del producto

| Experiencia | Rutas | Criterio visual y densidad |
|---|---|---|
| **Comercial pública** | `/bienvenida` | Editorial a sangre completa, fotografía protagonista, composición asimétrica, cero tarjetas repetitivas. |
| **Experiencia de compra** | `/cliente/*`, `/catalogo/*` | Vitrina limpia centrada en fotografía, código SKU, precio `HNL` y disponibilidad clara (`Disponible`, `Apartado`, `Vendido`). |
| **Centro de ayuda** | `/ayuda/*` | Buscador central reconocible, categorías claras, separación comprador/vendedor, sin espacios vacíos reservados. |
| **Operación del vendedor** | `/dashboard`, `/live-activo`, `/pedidos`, `/productos`, `/clientes`, `/resumen` | Productividad y legibilidad sobre `--canvas`, bordes `1px`, tipografía `DM Sans` + `IBM Plex Mono`, sin estética editorial decorativa. |

---

## 5. Criterios responsive, accesibilidad y patrones prohibidos

- **Breakpoints validados:** `360px`, `390px`, `430px`, `768px`, `1024px`, `1440px`, `1920px` (enfoque *mobile-first*).
- **Controles táctiles y foco:** mínimo `44×44 px` en botones/enlaces interactivos; `:focus-visible` visible; soporte de `prefers-reduced-motion: reduce`.
- **Patrones prohibidos:** píldoras/eyebrows en mayúsculas encima de cada título (`section-eyebrow`, `kicker`), rejillas repetitivas de 4 tarjetas idénticas, degradados o glassmorphism sin propósito, tablas administrativas en el hero, botones que parezcan deshabilitados.

---

## 6. Pendientes funcionales registrados para Codex (fuera de alcance UX/UI)

1. **Bloqueo de `/bienvenida` ante fallo de `GET /api/auth/role-policy`:** `AccountPolicyService.load()` pasa por `networkStateInterceptor` (`frontend/src/app/services/network-state.interceptor.ts`), que ante `status === 0 || 504` activa `pwa.sinConexion()` y oculta todo `<router-outlet>` en `app.html`. Evaluar excluir consultas opcionales públicas de ese bloqueo global.
2. **Enlace «Explorar tiendas» (`/cliente/inicio` y `/tiendas`):** El backend `/api/public/explorar/{vendedores,eventos,buscar}` ya es público sin autenticación, pero en Angular la ruta `/cliente/inicio` está protegida por `canActivate: [accesoRol]` (`roles: ['cliente']`) y `/tiendas` no existe (404). Habilitar exploración sin sesión requiere decisión de rutas/permisos de Codex.
3. **Ruta `/registro`:** devuelve 404 de cliente (las rutas activas son `/register-vendedor` y `/register-cliente`).
4. **Placeholder de contraseña en registro:** resuelto en UX/UI 04C.2 (placeholder corto `"Mínimo 15 caracteres"` + requisito explícito `"Mínimo 15 caracteres y máximo 72 bytes UTF-8."`).
5. **Campos de descubrimiento en `/api/public/explorar/vendedores`:** actualmente el DTO público expone `vendedorId`, `nombrePublico`, `descripcion`, redes (`facebook`, `instagram`, `tiktok`, `whatsapp` si `mostrarWhatsApp !== false`) y `enlaceLive`, sin fotografía de portada, categoría ni conteo de artículos visibles. Para enriquecer la exploración visual con fotografía real de cada tienda se requerirá ampliación controlada del DTO público por parte de Codex.

---

## 7. Cierre UX/UI 04C.5 y deuda técnica de presupuestos CSS

- **Correcciones públicas aplicadas (`antigravity/ux-ui-04c5` desde `7dad230`):** contraste blanco de `"Inicio"` sobre fotografía hero sin scroll, visibilidad del `.skip-link` (`Saltar al contenido`) por encima de banners fijos, altura táctil `>= 44 px` en `.brand`, controles de autenticación (`Mostrar`, pestañas de rol, enlaces inferiores) y documentos legales, alineación visual de páginas legales y `404` a «Comercio Visual», y ajuste envolvente/foco en pestañas y buscador de `/tiendas` y `/cliente/inicio`.
- **Deuda técnica — 11 avisos de presupuesto CSS (`8.00 kB` warning / `12.00 kB` error en `angular.json`):**
  - *Públicos / compartidos (3):* `catalogo-publico.css` (`11.66 kB`), `inicio-cliente.css` (`8.72 kB`), `app.css` (`8.62 kB`).
  - *Privados `04D` (8, fuera de alcance actual):* `dashboard.css` (`11.96 kB`), `usuarios.css` (`11.95 kB`), `live-activo.css` (`11.47 kB`), `cabina-eventos.css` (`11.38 kB`), `productos.css` (`10.53 kB`), `pedidos.css` (`10.09 kB`), `resumen.css` (`8.94 kB`), `entrega-dialog.css` (`8.49 kB`).
  - *Riesgo real:* `catalogo-publico.css` (`11.66 kB`), `dashboard.css` (`11.96 kB`) y `usuarios.css` (`11.95 kB`) están a menos de `0.35 kB` del umbral de error (`12.00 kB`); agregar reglas nuevas sin extraer utilidades a `styles.css` o dividir subcomponentes puede romper el build de producción.
- **Límites de accesibilidad y rendimiento:** la auditoría con lector de pantalla real (NVDA/VoiceOver), pruebas en dispositivos físicos y medición de Core Web Vitals de campo siguen pendientes y no se declara certificación WCAG completa.
