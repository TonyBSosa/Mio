# Backlog UX/UI — MIO-DEV

Responsable de diseño, UX/UI y presentación frontend: Antigravity.
Responsable de lógica, arquitectura, backend, integraciones, seguridad y pruebas: Codex.
Base funcional auditada: `08dd6a4` (`feature/tiktok-live-integration`, cierre 7.7 y 7.7.1).
Rama de implementación UX/UI 01: `antigravity/ux-ui-01` (worktree independiente, solo presentación Angular).
Este documento no autoriza cambios de API, negocio, permisos, exposición remota ni incremento 8.
Las rutas se indican relativas a `frontend/src/app`; los contratos se verifican también en backend.

## Estado tras ejecución de UX/UI 01

| Prioridad | Mejora ejecutada por Antigravity en UX/UI 01 | Estado | Componentes Angular actualizados | Contrato conservado |
|---|---|---|---|---|
| Alta | Separar visualmente reserva aceptada, confirmación del comprador, cobro registrado y entrega; centralizar pedidos y apartados sin acordeón colapsado ni duplicación de importes | Completado (`UX/UI 01`) | `pages/live-activo/cabina-eventos.*`, `pages/catalogo-publico/compras-tienda.*`, `pages/pedidos/pedidos.*`, `shared/solicitudes-apartado/*` | `confirmada` reserva stock; `compradorConfirmadoEn` no equivale a `pagada`; `estadoPago`/`estadoEntrega` independientes; reservas con `pedidoId` / `reservaSolicitudId` se contabilizan una sola vez. |
| Alta | Distinguir coincidencia provisional, identidad verificada y revisión pendiente con mensajes accesibles y compactos | Completado (`UX/UI 01`) | `shared/buyer-live-link/*`, `pages/catalogo-publico/compras-tienda.*` | `provisional` NO autoriza consultar reservas privadas ni cancelar/confirmar. Sin inputs de `username`, `open_id` ni Webcast ID para el comprador; revisión excepcional disponible como flujo secundario. |
| Alta | Explicar claramente el plazo de recuperación OAuth y el vencimiento comercial por separado | Completado (`UX/UI 01`) | `pages/live-activo/cabina-eventos.*`, `pages/catalogo-publico/compras-tienda.*`, `shared/solicitudes-apartado/*`, `pages/pedidos/pedidos.*` | `reclamableHasta` no libera inventario ni sustituye `venceEn`; asociación verificada conserva acceso propio. Fechas UTC formateadas consistentemente en `es-HN` y moneda `HNL` (`L`). |
| Alta | Hacer reconocible el modo manual/automático y que los cambios afectan solo nuevas aceptaciones | Completado (`UX/UI 01`) | `pages/live-activo/cabina-eventos.*` | `politicaReservas.aceptacionLive` (`manual` / `automatica`) y `reclamacionHoras` (`12` / `24` / `48`) visibles en barra principal; no retroactivo; solicitudes ambiguas permanecen en revisión manual. |
| Alta | Destacar procedencia y límites del ensayo controlado, separando configurar cuenta de verificar titularidad y traduciendo estados técnicos | Completado (`UX/UI 01`) | `pages/live-activo/cabina-eventos.*`, `pages/catalogo-publico/catalogo-publico.*`, `shared/utils/formato-comercial.ts` | `source` (`SIMULATED` / `TIKTOK_CONTROLLED` / `TIKTOK_LIVE`) y `externalCaptureAllowed` vienen del servidor. Etiquetas de ensayo visibles; captura externa real bloqueada; `connected`/`disconnected` traducidos a español. |
| Alta | Rediseñar tarjetas de Vitrina pública priorizando foto, nombre, precio HNL y código único, diferenciando `Disponible`, `Apartado` y `Vendido` | Completado (`UX/UI 01`) | `pages/catalogo-publico/catalogo-publico.*` | Acciones de apartado deshabilitadas cuando no está disponible; piezas apartadas visibles con franja informativa cuando el catálogo público las incluye; controles locales `Mostrar apartados` y `Mostrar vendidos` sobre el conjunto autorizado por API. |
| Alta | Rediseñar `Mi bolsa y mis compras` separando reservas activas, pendientes de pago, bolsa e historial, agrupando por tienda y priorizando la tienda visitada | Completado (`UX/UI 01`) | `pages/catalogo-publico/compras-tienda.*`, `pages/catalogo-publico/catalogo-publico.*` | Totales y estados provienen de `/api/carrito`; cancelar mantiene dos pasos. Decisión 04/12/2026: la reserva aceptada permite cargar comprobante en el mismo modal, sin otra confirmación de compra. Solo aprobar el comprobante registra pago y pedido. |
| Media | Facilitar entrada desde historial de LIVE a gestión comercial y revisión post-LIVE | Completado (`UX/UI 01`) | `pages/lives/lives.*`, `pages/pedidos/pedidos.*`, `pages/live-activo/live-activo.*` | Enlace directo a `/pedidos?liveId=...` con barra de cierre comercial post-LIVE y revisión de cabina/identidad en modal dedicado sin reconectar captura activa. |
| Media | Dar contexto y advertencias claras a aprobación asistida y cobro tradicional | Completado (`UX/UI 01`) | `pages/live-activo/cabina-eventos.*`, `pages/pedidos/pedidos.*` | Aprobación asistida mantiene evidencia obligatoria (`20–500` caracteres) y `verificacionIndependiente=true`; cobro tradicional exige confirmación explícita `pagoRecibido=true`. |
| Media | Mejorar jerarquía, agrupación, legibilidad móvil, navegación por teclado y estados vacíos | Completado (`UX/UI 01`) | `styles.css`, `app.css`, `pages/pedidos/*`, `pages/catalogo-publico/*`, `pages/live-activo/*` | Pestañas accesibles con flechas (`ArrowLeft`/`ArrowRight`), `:focus-visible`, objetivos táctiles `>= 40–44px`, cero desbordamiento horizontal en móvil/tablet/escritorio. |
| Media | Evitar que IDs internos de emisor distintos se interpreten como personas distintas | Completado (`UX/UI 01`) | `shared/buyer-live-link/*`, `pages/live-activo/cabina-eventos.*` | No se exponen identificadores internos ni `openId`/Webcast IDs en la interfaz. |

## Pendiente para iteraciones UX/UI posteriores

- **UX/UI 02**: Centro de ayuda, preguntas frecuentes (FAQ) y rediseño integral de la página de bienvenida (`/bienvenida`).

## Contratos HTTP y estado que no debe reinterpretar la interfaz

- Cabina: `GET /api/cabina/:liveId` y `PATCH /config` (sufijo de esa ruta). Configuración
  autorizada por vendedor/LIVE activo. Aceptación manual: `POST /requests/:id` con `accion`
  `confirmar`/`rechazar`. Conexión/desconexión y selección de productos siguen el contrato vigente.
- Estado de identidad: `GET /api/buyer-live-link/:vendedorId` con sesión MIO. `available`,
  `requiresTikTok`, `linked`, `provisional`, `requiresReview` y `challengeAvailable` son independientes;
  `linked` puede coexistir con otra coincidencia provisional. No usar `linked` como permiso sobre
  todas las reservas ni todos los emisores. La API del carrito filtra cada reserva propia.
- Desafío excepcional y solicitud de revisión: `POST /api/buyer-live-link/:vendedorId/challenge`
  y `/review`, cuerpo `{}`. Nunca enviar `username` ni IDs de otro usuario para asociar cuentas.
  Un desafío consume código único/temporal observado desde el mismo sujeto estable/contexto.
- Revisión del vendedor: `POST /api/cabina/:liveId/claims/:id`. `accion` `aprobar`/`rechazar`;
  `aprobar` exige `verificacionIndependiente=true` y evidencia de 20–500 caracteres. El cliente
  no puede crear pruebas ni resolver contradicciones de titularidad por sí mismo.
- Gestión tradicional: `POST /api/cabina/:liveId/traditional/:id`; `accion` `cancelar`/`cobro` y
  `pagoRecibido=true` para cobro. Solo vendedor propio y reservas válidas. Entregas usan Pedidos.
- Carrito: `GET /api/carrito` y `POST /revisar`, `/confirmar`, `/cancelar` bajo ese prefijo.
  Selección por `vendedorId`/`reservaIds`; precio/totales y transacciones son del servidor.
  Idempotencia no implica pago ejecutado. Respetar cotización y errores de concurrencia.
- OAuth: conservar `TikTokLogin` y `TikTokLoginService`: popup, comprobaciones de origen,
  secretos fuera de URLs/frontend y retorno validado a `/catalogo/:vendedorId`. Mantener login
  convencional; no convertir `username` en credencial ni tomar `display_name` como ID estable.
- Rutas DEV privadas siguen en loopback con filtros de origen/roles; ninguna mejora de
  presentación autoriza cambios de ngrok, gateway, MongoDB, administración o producción.

Servicios Angular relacionados: `services/cabina.service.ts`, `buyer-live-link.service.ts`,
`carrito.service.ts`, `solicitud-apartado.service.ts`, `tiktok-login.service.ts` y `catalogo-publico.service.ts`.
Pruebas verificadas (`19` archivos, `120` pruebas en verde): `cabina-eventos.spec.ts`, `buyer-live-link.spec.ts`,
`compras-tienda.spec.ts`, `vitrina-publica.spec.ts`, `pedidos.spec.ts`, `solicitudes-apartado.spec.ts` y `services/tiktok-login.service.spec.ts`.

## Dependencias que requieren coordinación de lógica/API posterior con Codex

| Propuesta / Requerimiento | Trabajo previo de Codex (Backend / Dominio) | Trabajo posterior de Antigravity (Frontend) |
|---|---|---|
| **Políticas independientes en servidor para mostrar/ocultar apartados y vendidos en Vitrina** | Hoy `catalogoPublicoService.js` fuera de LIVE filtra solo `estado === 'activo'`, y en LIVE usa un único booleano `cabina.mostrarAgotados`. Agregar banderas independientes (`mostrarApartados`, `mostrarVendidos`) en `PerfilVendedor` y `Live.cabina` para devolver piezas `apartado` y `vendido` según política de la tienda. | Conectar los interruptores del vendedor (`Perfil público` y `Cabina Live`) a las nuevas banderas del servidor, manteniendo los filtros locales del comprador en `CatalogoPublico`. |
| **Fotografía de producto (`foto`) en líneas de `GET /api/carrito`** | Incluir `foto` sanitizada (`http`/`https`) en el DTO `ReservaLinea` de `carritoService.js` para mostrar miniaturas también en reservas de otras tiendas no abiertas actualmente en vitrina. | Consumir `linea.foto` directamente en `ComprasTienda` como fuente primaria antes del respaldo local `fotosMapa`. |
| **Vínculo explícito `clienteId` o gestión tradicional para apartados de vitrina (`liveId = null`)** | Permitir asociar opcionalmente `SolicitudApartado` al directorio `Cliente` del vendedor (sin exponer datos privados) y habilitar un endpoint equivalente a `traditional/:id` para reservas creadas desde vitrina fuera de un LIVE cuando el cobro ocurre por fuera de MIO. | Habilitar el botón `Registrar cobro externo` / `Cancelar apartado` también en reservas de origen `vitrina` y unificar por ID exacto en `Por comprador`. |
| **Funcionalidad futura: «Avisarme si se libera» en piezas apartadas** | Diseñar modelo de suscripción de interés por `productoId` + comprador autenticado, límites anti-abuso (rate-limit), expiración automática al venderse definitivamente, privacidad (no exponer quién apartó ni cuántos esperan) y canal real de aviso (correo/in-app) al liberarse por cancelación o vencimiento. | Incorporar CTA secundario real «Avisarme si se libera» exclusivamente cuando exista endpoint y estado de suscripción respaldado por backend (nunca como botón simulado). |
| **Actualizar automáticamente compras tras revisión asistida, sin cerrar/reabrir el panel** | Definir señal autorizada o polling acotado, expiración de sesión, idempotencia y limpieza; no ampliar acceso a coincidencias provisionales. | Diseñar estado de espera y confirmación accesible con los datos autorizados. |
| **Mostrar etiqueta de confianza/origen detallada para auditoría del vínculo** | Evaluar DTO sanitizado por rol; no entregar `openId`/Webcast IDs ni referencias privadas en la vitrina. | Diseñar etiquetas a partir del DTO acordado, sin inferencias de propiedad. |
| **Paginación/búsqueda de historial comercial y revisión** | Definir cursores/filtros y aislamiento; límites actuales no deben ocultarse o eludirse en cliente. | Diseñar navegación y vacíos acordes con el contrato paginado. |
| **Mostrar plazos adicionales en líneas del carrito** | Acordar campos de fecha y semántica para legado sin `reclamableHasta`; no fabricar fechas en frontend. | Presentar fechas distintas y explicar ausencia de datos históricos. |

Estas dependencias están documentadas, no implementadas ni iniciadas en backend. Para cada cambio, acordar alcance/API con Codex, implementar presentación con Antigravity y validar pruebas consumidoras, accesibilidad, sesiones y permisos. No eliminar verificación de propiedad para simplificar la UX.

## Integración UX/UI 01 y UX/UI 02 — 02/12/2026

Integradas secuencialmente en develop mediante cherry-pick auditado: UX/UI 01 (edd1084 → 15b46d7) y UX/UI 02 (7ede02f → 0ddb861), sin conflictos. Validaciones independientes y CI: docs/integracion/UX-UI-INTEGRACION.md. No se implementaron las dependencias de API de este backlog.

Procedencia gráfica: UX/UI 02 retira las tres fotografías pendientes y sustituye favicon por recursos propios declarados por Antigravity; sin referencias residuales a las fotografías. Se conserva el historial, sin reescritura. Ver docs/seguridad/RECURSOS-GRAFICOS-PENDIENTES.md y UX-UI-02.md.

Pendientes UX/UI 02: confirmar canal formal de soporte; persistencia de la guía en servidor solo si se acuerda otro alcance (actualmente local por dispositivo).

## Incremento 7.8 — contrato funcional mínimo, 02/12/2026

- Ruta autenticada `/cuenta` para ambos roles: habilitar/alternar comprador y vendedor
  y vincular TikTok. Enlaces en shells existentes; sin rediseño ni CSS nuevo.
- `POST /api/auth/role`: `{rol: 'cliente'|'vendedor', confirmar?: true, password?: string}`.
  Habilitar una capacidad nueva exige consentimiento y contraseña local vigente o
  sesión OAuth emitida hace menos de cinco minutos. Alternar capacidades existentes
  no crea cuentas. Responde perfil sanitizado con `roles` y `rol` activo; conservar
  token y `_id`, navegar al espacio correspondiente solo tras éxito del servidor.
- `POST /api/auth/tiktok/link/begin`: sesión local Bearer + Origin exacto, cuerpo
  `{password, autorizar: true}`. `link/complete` recibe `{id, secret, proof}` con
  la misma sesión local. Reutiliza popup, cookie/state y postMessage comprobados.
  No acepta usuario destino, roles, correo ni username como instrucciones de vínculo.
- Vincular responde `{linked:true}` y conserva sesión MIO. Un conflicto no cambia
  cuenta ni fusiona historial. Sin consentimiento no abrir popup; al finalizar o fallar
  borrar contraseña en memoria. El estado OAuth viene del servidor; apagado por defecto.
- `roles` enumera capacidades; `rol` es el modo activo de la sesión. La interfaz no
  concede permisos. Administración no se habilita por autoservicio. Propiedad e
  identidad Webcast mantienen los contratos previos; OAuth no acredita comentarios.
- Pruebas: cuenta (4) y TikTok service (5); regresión Angular (128). La presentación
  avanzada queda con Antigravity, sin iniciar dependencias ajenas de este backlog.

## Integración aprobada 7.8 — 02/12/2026

Commit 6569a8a integrado en develop por fast-forward sobre 47ffb0d, sin conflictos ni
cambios adicionales de frontend o contratos. Regresión final en develop: 128 Angular,
250 registros Node y smoke de vitrina 13/13 aprobados; build con ocho avisos CSS heredados.
Seguimiento y evidencia: docs/integracion/INCREMENTO-7.8.md y tests-integracion-7.8.json.

Pendientes sin iniciar: validación OAuth real con autorización Sandbox específica y
procedimiento seguro para duplicados históricos, con prueba de titularidad independiente
y conservación del historial. No diseñar fusión automática ni usar username como prueba.
Captura real de comentarios deshabilitada; no cambian las dependencias previas del backlog.

## Pendientes registrados en aceptación E1.1 — sin implementar

Responsable de presentación: Antigravity. Estos pendientes no autorizan código,
cambios de API ni un nuevo incremento.

| Pendiente | Criterios de aceptación | Dependencias y coordinación |
|---|---|---|
| Retirar el bloque invasivo «Primeros pasos en MIO» del dashboard principal | Dashboard sin el bloque invasivo; acceso discreto a tutoriales/videos; opción persistente «No volver a mostrar»; Ayuda permite acceder nuevamente al contenido aunque se oculte. | Reutilizar Ayuda existente y recursos aprobados. Acordar si la preferencia persiste por dispositivo o por cuenta; si requiere datos/API, Codex define contrato antes de implementar. No incorporar proveedores ni recursos externos implícitamente. |
| Informar enlace de recuperación inválido o vencido antes de pedir nueva contraseña | Mostrar el estado inválido/vencido/usado antes del formulario; enlace válido permite continuar. Errores de red se distinguen de enlace inválido. Backend revalida vigencia, consumo único y credenciales al confirmar, incluso si cambia el estado después de la comprobación inicial. | Antigravity implementa presentación; Codex revisa si existe contrato de consulta de vigencia o se necesita uno nuevo, con privacidad y límites antiabuso. La sintaxis del enlace en frontend no acredita vigencia. No registrar tokens ni enviarlos en query strings. No implementado en E1.1. |

## Pendiente tras el recorrido de comprobantes (04/12/2026)

El siguiente paso de Mi bolsa y mis compras reutiliza ComprobantesReserva sin navegar al perfil. El pulido visual avanzado corresponde a Antigravity. La definición del recorrido de entrega (punto común, local o envío personalizado) queda pendiente; no se cambió en esta entrega. Se conservan revisión de propiedad, plazos, privacidad de Supabase y transacción de aprobación. Contrato y evidencia: docs/VITRINA_DESEOS_Y_STOCK.md, sección Comprobante como siguiente paso de la ventana.
