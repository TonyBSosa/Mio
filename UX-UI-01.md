# MIO — UX/UI 01: Rediseño de la experiencia comercial

- **Rama**: `antigravity/ux-ui-01` (worktree independiente creado desde `08dd6a4` en `feature/tiktok-live-integration`)
- **Alcance**: Exclusivamente UX/UI, diseño visual, accesibilidad, experiencia responsive y lógica de presentación en Angular (`frontend/`).
- **Invariantes respetados**: Cero cambios en backend, base de datos, contratos de API, reglas comerciales, controles de identidad OAuth/LIVE o restricciones de captura externa.

---

## 1. Diagnóstico inicial

1. **Pedidos y apartados (`pages/pedidos`)**:
   - Las solicitudes y apartados activos estaban ocultos dentro de un `<details>` colapsado (`Solicitudes de apartado de compradores`), desconectados de los KPIs y de los saldos por cobrar.
   - No existía filtro unificado para los 8 estados comerciales ni consolidación visual de reservas + pedidos por comprador o cierre post-LIVE.
2. **Vitrina pública (`pages/catalogo-publico`)**:
   - Encabezado con acciones duplicadas (`Consultar mis compras` repetido en cabecera y bloque LIVE, más botón separado `Mi bolsa`).
   - Tarjetas con estados en minúscula (`disponible`, `apartado`, `vendido`), precio sin formato monetario consistente y ausencia de controles independientes para mostrar u ocultar piezas apartadas y vendidas.
3. **Experiencia del comprador (`compras-tienda` y `buyer-live-link`)**:
   - El modal apilaba en una sola columna larga verificación de identidad, bolsa, reservas activas, pendientes e historial sin pestañas, sin miniaturas de producto y sin priorizar la tienda visitada.
4. **Cabina Live (`pages/live-activo/cabina-eventos`)**:
   - Estado técnico sin traducir (`connected`, `disconnected`), modo de aceptación (`manual` vs `automática`) escondido dentro del acordeón de configuración, simulador ocupando espacio primario y ausencia de conmutador móvil entre solicitudes y chat.
5. **Consistencia general**:
   - `index.html` declaraba `lang="en"`, `LOCALE_ID` no estaba fijado en `es-HN` y coexistían llamadas dispersas a `'en-US'` junto con formatos manuales de moneda y fecha.

---

## 2. Decisiones de diseño e implementación por módulo

### Módulo 1 — Pedidos y apartados (`Alta`)
- **Eliminación del acordeón oculto**: Los apartados activos y solicitudes pendientes aparecen de inmediato en un tablero abierto (`Apartados activos y solicitudes`) integrado con la tabla/tarjetas de pedidos.
- **No duplicación de importes**: Se verifica `s.pedidoId` y `pedido.reservaSolicitudId`; toda reserva ya convertida en pedido (`convertida_pedido`) se excluye del tablero y de los subtotales de apartados, contabilizándose una única vez como pedido con etiqueta `Reserva convertida`.
- **Franja ejecutiva de 5 KPIs interactivos**: `En gestión activa`, `Apartados activos`, `Pendiente de cobro` (con importe `L` y unidades consolidadas), `Por entregar` e `Historial cerrado`.
- **Diferenciación de 8 estados comerciales y filtros**: Selector unificado por estado (`Reservado`, `Confirmado por comprador`, `Pendiente de pago`, `Pagado`, `Por entregar`, `Entregado`, `Cancelado`, `Vencido`), comprador y origen (`Venta directa`, `Vitrina pública`, `Transmisiones LIVE` o un LIVE específico vía `?liveId=`).
- **Agrupación por comprador (`Por comprador`)**: Une pedidos y apartados activos de una misma compradora cuando coincide su registro o su `@usuarioTikTok` observado, mostrando desglose y saldo consolidado por cobrar.
- **Gestión post-LIVE**: `Eventos Live` (`pages/lives`) incorpora acceso directo `Pedidos y cobros →` (`/pedidos?liveId=...`) y traslada la revisión de reclamos/eventos post-LIVE a un `mio-modal` limpio (`?revisar=...`). En `Pedidos` se habilitan acciones post-LIVE autorizadas por contrato (`Comprobantes de pago`, `Registrar cobro externo` con verificación explícita `pagoRecibido` y `Cancelar apartado`).

### Módulo 2 — Vitrina pública (`Alta`)
- **Tarjetas centradas en producto**: Fotografía protagonista en proporción `4:4.3`, insignia única de código SKU (`chip-codigo`), categoría, título claro, precio tabular `L 0,000.00` (`es-HN`) y estados semánticos `Disponible`, `Apartado` y `Vendido`.
- **Visibilidad clara de apartados**: Las piezas apartadas que entrega el catálogo permanecen visibles con franja ámbar (`Pieza apartada · Se libera si vence o se cancela`) y botón deshabilitado (`Apartado temporalmente`), evitando acciones inválidas.
- **Simplificación de cabecera y controles**: Se unificaron los accesos del comprador en un único botón principal `Consultar mis compras` con contador `Bolsa: X`. En el panel de filtros se añadieron interruptores independientes `Mostrar apartados` y `Mostrar vendidos` sobre las piezas servidas por el catálogo público.
- **Actualización de disponibilidad**: Además del refresco periódico existente, la vitrina recarga silenciosamente el catálogo al recuperar visibilidad de pestaña (`visibilitychange`) y al cerrar el modal de compras tras cancelar una reserva.

### Módulo 3 — Experiencia del comprador (`Alta`)
- **Separación en 4 pestañas accesibles (`role="tablist"`)**: `Reservas activas`, `Pendientes de pago`, `Mi bolsa` (intención local sin bloqueo de stock) e `Historial`, navegables con teclado (`ArrowLeft` / `ArrowRight`, `Home`, `End`).
- **Priorización por tienda**: Las compras se agrupan por vendedor ubicando siempre en primer lugar la tienda que el comprador está visitando con la insignia `Tienda que visitas`.
- ** Claridad visual y acciones seguras**: Se muestran miniaturas (vía mapa de catálogo de la tienda activa o ficha limpia de código), precios HNL, estados semánticos, plazos de vencimiento, selección rápida por tienda, tarjeta destacada de cotización previa a confirmar y cancelación protegida con confirmación en dos pasos.
- **Identidad segura y discreta (`mio-buyer-live-link`)**: Banner compacto que diferencia `Identidad verificada`, `Coincidencia provisional` (sin exponer datos privados ni habilitar acciones sobre reservas ajenas) y `Vincular TikTok`, conservando el código/revisión excepcional dentro de un desplegable secundario.

### Módulo 4 — Cabina Live
- **Estado de conexión e indicadores claros**: Traducción íntegra al español (`Conectado`, `Reconectando…`, `Desconectado`, `Transmisión finalizada`) junto al sello visible `ENSAYO CONTROLADO · SIN CAPTURA EXTERNA` cuando aplica.
- **Diferenciación Manual vs Automática en primer plano**: Barra superior dedicada con control segmentado `Manual` / `⚡ Automática (códigos claros)` y selector de ventana de `Recuperación OAuth` (`12`, `24`, `48 horas`), aclarando que los cambios solo rigen nuevas aceptaciones.
- **Organización de solicitudes y chat**: Filtros rápidos (`Todas`, `Por atender`, `Aceptadas`), etiquetas por solicitud (`⚡ Automática` / `✓ Manual`), separación explícita entre `Recuperación OAuth` (`reclamableHasta`) y `Vence` (`venceEn`), conmutador móvil de paneles (`Ambos paneles` | `Solicitudes` | `Chat`) y configuraciones secundarias / simulador DEV colapsados por defecto.

### Módulo 5 — Consistencia general y accesibilidad
- **Localización `es-HN` y moneda `HNL`**: `<html lang="es-HN">`, registro global de `localeEsHn` en `LOCALE_ID` y utilitario compartido `shared/utils/formato-comercial.ts` (eliminando formatos `'en-US'` residuales en `dashboard` y `live-activo`).
- **Accesibilidad y responsive**: Contraste WCAG AA sobre paleta mineral/esmeralda de MIO, foco `:focus-visible` nítido, áreas táctiles `>= 40–44px`, confirmaciones inline en dos pasos para acciones irreversibles, `scroll-padding-block-end` para barra móvil fija y cero desbordamiento horizontal validado en escritorio (`1440px`), tablet (`768px`) y móvil (`375px`).

---

## 3. Funcionalidad futura documentada: «Avisarme si se libera»

> **Importante**: Siguiendo las restricciones del encargo, **no se implementaron botones simulados ni alertas ficticias** en la interfaz para productos apartados.

### Propuesta funcional y de experiencia para próxima iteración con soporte Backend
- **Objetivo comercial**: Cuando una pieza única está en estado `Apartado`, permitir a otros compradores interesados solicitar un aviso real por si la reserva vence o se cancela y la pieza vuelve a `Disponible`.
- **Flujo UX propuesto (cuando exista backend)**:
  1. En tarjetas con estado `Apartado`, habilitar acción secundaria `Avisarme si se libera` (requiriendo sesión verificada de comprador).
  2. Al activarla, cambiar a estado `Aviso activado · Cancelar aviso`, indicando que **no reserva la pieza ni garantiza prioridad**, solo envía una notificación si regresa a `Disponible`.
  3. Si la reserva se convierte en pedido pagado (`Vendido`), extinguir silenciosamente las suscripciones pendientes de esa pieza.
- **Trabajo previo requerido de Codex**:
  - Modelo `AlertaDisponibilidadProducto` (`productoId`, `vendedorId`, `compradorUsuarioId`, `estado`, `createdAt`, índice único compuesto + rate-limit por comprador).
  - Endpoints autenticados `POST /api/public/catalogo/:vendedorId/productos/:productoId/alerta-liberacion` y `DELETE` equivalente, más bandera booleana `alertaActivaComprador` cuando exista sesión.
  - Emisión del aviso real (correo transaccional o bandeja de notificaciones MIO) enganchada a los eventos reales de liberación de inventario (expiración o cancelación), sin revelar datos del comprador que tenía el apartado ni el número de interesados.

---

## 4. Requerimientos de Backend documentados para Codex

1. **Controles independientes en servidor para `mostrarApartados` y `mostrarVendidos`**:
   - *Situación actual*: `catalogoPublicoService.js` solo devuelve productos con `estado === 'activo'` cuando no hay LIVE activo, y durante un LIVE utiliza un único booleano `cabina.mostrarAgotados` para apartados y vendidos juntos.
   - *Requerimiento para Codex*: Incorporar `mostrarApartados: boolean` y `mostrarVendidos: boolean` independientes en `PerfilVendedor` (vitrina general) y `Live.cabina` (durante transmisión) para que el backend entregue u oculte cada grupo según la política del vendedor. El frontend ya dispone de controles independientes de visualización para el comprador sobre las piezas recibidas.
2. **Miniatura de producto (`foto`) en `GET /api/carrito`**:
   - *Situación actual*: El mapeo `line()` en `carritoService.js` no incluye `foto` del producto. `ComprasTienda` resuelve la fotografía para los artículos de la tienda visitada mediante `fotosPorProducto` de `CatalogoPublico`, mostrando una ficha limpia con el código SKU para otras tiendas.
   - *Requerimiento para Codex*: Incluir `foto` sanitizada (`http`/`https`) en `ReservaLinea` de `/api/carrito` para mostrar miniaturas en todas las tiendas agrupadas.
3. **Gestión tradicional offline para apartados originados en Vitrina (`liveId = null`)**:
   - *Situación actual*: `POST /api/cabina/:liveId/traditional/:id` exige un `liveId` válido, por lo que reservas confirmadas desde vitrina pública sin LIVE asociado no disponen de endpoint de cobro/cancelación tradicional asistida si el comprador pierde acceso.
   - *Requerimiento para Codex*: Exponer acción equivalente en `/api/solicitudes-apartado/:id/tradicional` (con las mismas garantías de `pagoRecibido=true` y creación no duplicada de pedido) y evaluar vínculo opcional `clienteId` en `SolicitudApartado`.

---

## 5. Validación técnica y visual ejecutada

- **Pruebas unitarias Angular**: `npm --prefix frontend test -- --watch=false` → **19 suites aprobadas, 120 pruebas en verde (0 fallos)**.
- **Build de producción**: `npm --prefix frontend run build` → **Exitoso (`exit code 0`)**, chunks lazy generados sin errores de presupuesto ni advertencias de compilador.
- **Validación visual con datos controlados**: Verificada comparativamente (`08dd6a4` vs `antigravity/ux-ui-01`) en escritorio (`1440×900`), tablet (`768×1024`) y móvil (`375×812`) para `Pedidos y apartados`, `Vitrina pública`, `Mi bolsa y mis compras` y `Cabina Live`, comprobando navegación por teclado en pestañas, cero errores de consola y cero desbordamiento horizontal.

---

## 6. Archivos creados y modificados

- `frontend/src/index.html`
- `frontend/src/styles.css`
- `frontend/src/app/app.config.ts`
- `frontend/src/app/app.css`
- `frontend/src/app/shared/utils/formato-comercial.ts` *(nuevo)*
- `frontend/src/app/services/solicitud-apartado.service.ts`
- `frontend/src/app/shared/solicitudes-apartado/solicitudes-apartado.ts`
- `frontend/src/app/shared/solicitudes-apartado/solicitudes-apartado.html`
- `frontend/src/app/shared/solicitudes-apartado/solicitudes-apartado.css`
- `frontend/src/app/shared/buyer-live-link/buyer-live-link.ts`
- `frontend/src/app/pages/pedidos/pedidos.ts`
- `frontend/src/app/pages/pedidos/pedidos.html`
- `frontend/src/app/pages/pedidos/pedidos.css`
- `frontend/src/app/pages/pedidos/pedidos.spec.ts`
- `frontend/src/app/pages/lives/lives.ts`
- `frontend/src/app/pages/lives/lives.html`
- `frontend/src/app/pages/lives/lives.css`
- `frontend/src/app/pages/catalogo-publico/catalogo-publico.ts`
- `frontend/src/app/pages/catalogo-publico/catalogo-publico.html`
- `frontend/src/app/pages/catalogo-publico/catalogo-publico.css`
- `frontend/src/app/pages/catalogo-publico/vitrina-publica.spec.ts`
- `frontend/src/app/pages/catalogo-publico/compras-tienda.ts`
- `frontend/src/app/pages/catalogo-publico/compras-tienda.html`
- `frontend/src/app/pages/catalogo-publico/compras-tienda.css`
- `frontend/src/app/pages/catalogo-publico/compras-tienda.spec.ts`
- `frontend/src/app/pages/live-activo/cabina-eventos.ts`
- `frontend/src/app/pages/live-activo/cabina-eventos.html`
- `frontend/src/app/pages/live-activo/cabina-eventos.css`
- `frontend/src/app/pages/live-activo/cabina-eventos.spec.ts`
- `frontend/src/app/pages/live-activo/live-activo.ts`
- `frontend/src/app/pages/live-activo/live-activo.html`
- `frontend/src/app/pages/dashboard/dashboard.ts`
- `frontend/src/app/pages/dashboard/dashboard.html`
- `UX-BACKLOG.md`
- `UX-UI-01.md` *(nuevo)*
