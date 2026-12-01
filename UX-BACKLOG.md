# Backlog UX/UI — MIO-DEV

Responsable de diseño, UX/UI y presentación frontend: Antigravity.
Responsable de lógica, arquitectura, backend, integraciones, seguridad y pruebas: Codex.
Base funcional auditada: 79a3f07 y cierre 7.7.1. Este documento no autoriza cambios de API,
negocio, permisos, exposición remota ni incremento 8. Propuestas pendientes, no rediseños ejecutados.
Las rutas se indican relativas a frontend/src/app; los contratos se verifican también en backend.

## Presentación pendiente sobre contratos existentes

| Prioridad | Mejora propuesta para Antigravity | Componentes Angular | Contrato a conservar |
|---|---|---|---|
| Alta | Separar visualmente reserva aceptada, confirmación del comprador, cobro registrado y entrega | pages/live-activo/cabina-eventos.*, pages/catalogo-publico/compras-tienda.*, pages/pedidos/pedidos.*, shared/solicitudes-apartado/* | confirmada reserva stock; compradorConfirmadoEn no equivale a pagada; estadoPago/estadoEntrega independientes. Un cobro tradicional puede existir sin confirmación del comprador. |
| Alta | Distinguir coincidencia provisional, identidad verificada y revisión pendiente con mensajes accesibles | shared/buyer-live-link/*, pages/catalogo-publico/compras-tienda.* | provisional NO autoriza consultar reservas privadas ni cancelar/confirmar. No añadir input de username, open_id o Webcast ID al comprador. |
| Alta | Explicar claramente el plazo de recuperación y el vencimiento comercial por separado | pages/live-activo/cabina-eventos.*, pages/catalogo-publico/compras-tienda.*, shared/solicitudes-apartado/* | reclamableHasta no libera inventario ni sustituye venceEn; asociación verificada conserva acceso propio. Fechas UTC, presentación en zona del usuario. |
| Alta | Hacer reconocible el modo manual/automático y que los cambios afectan solo nuevas aceptaciones | pages/live-activo/cabina-eventos.* | politicaReservas.aceptacionLive manual/automatica, reclamacionHoras 12/24/48; no aplicar aceptación ni plazos retroactivamente; ambiguas siguen en revisión. |
| Alta | Destacar procedencia y límites del ensayo, separando configurar cuenta de verificar titularidad | pages/live-activo/cabina-eventos.*, pages/catalogo-publico/catalogo-publico.* | source SIMULATED/TIKTOK_CONTROLLED/TIKTOK_LIVE y externalCaptureAllowed vienen del servidor. Un ID ficticio no verifica Webcast real. No ocultar etiquetas de ensayo ni habilitar captura bloqueada. |
| Media | Facilitar entrada desde historial a revisión de reservas después del LIVE | pages/lives/lives.*, pages/live-activo/cabina-eventos.* | LIVE finalizado permite consultar/gestionar lo autorizado; no permite reconectar o reconfigurar captura activa. Preservar vendedor y LIVE seleccionados. |
| Media | Dar contexto y advertencias claras a aprobación asistida y cobro tradicional | pages/live-activo/cabina-eventos.* | Username coincidente no es evidencia independiente. Atestación y descripción necesarias; cobro exige pagoRecibido explícito y registra pago fuera de MIO, no ejecuta transacción financiera. |
| Media | Mejorar jerarquía, agrupación, legibilidad móvil y estados vacíos de Cabina y Mis compras | pages/live-activo/cabina-eventos.{html,css}, pages/catalogo-publico/compras-tienda.{html,css} | Mantener productos/piezas únicos y selección por IDs; importes y disponibilidad autorizados por API; no reservas optimistas ni duplicar solicitudes. |
| Media | Homogeneizar foco, teclado, etiquetas, contraste y anuncios de carga/error/resultado | componentes anteriores, shared/ui/modal/* y shared/tiktok-login/* | Mantener controles deshabilitados durante peticiones, errores 401/403/404/409/503, limpieza de sockets/timers y navegación segura de OAuth. |
| Media | Evitar que IDs internos de emisor distintos se interpreten como personas distintas | shared/buyer-live-link/*, pages/live-activo/cabina-eventos.* | usuarioId MIO, openId de app OAuth, emisor._id por contexto y Webcast externalId no son intercambiables. No mostrar identificadores privados ni deducir asociaciones en el navegador. |

No se afirma que exista una deficiencia visual concreta sin revisión de Antigravity; se priorizan
claridad de estados y acceso a funciones existentes. Conservar lenguaje español y estilos existentes
hasta acordar una propuesta visual. Evitar cambios visuales ajenos a estos flujos.

## Contratos HTTP y estado que no debe reinterpretar la interfaz

- Cabina: GET /api/cabina/:liveId y PATCH /config (sufijo de esa ruta). Configuración
  autorizada por vendedor/LIVE activo. Aceptación manual: POST /requests/:id con accion
  confirmar/rechazar. Conexión/desconexión y selección de productos siguen el contrato vigente.
- Estado de identidad: GET /api/buyer-live-link/:vendedorId con sesión MIO. available,
  requiresTikTok, linked, provisional, requiresReview y challengeAvailable son independientes;
  linked puede coexistir con otra coincidencia provisional. No usar linked como permiso sobre
  todas las reservas ni todos los emisores. La API del carrito filtra cada reserva propia.
- Desafío excepcional y solicitud de revisión: POST /api/buyer-live-link/:vendedorId/challenge
  y /review, cuerpo {}. Nunca enviar username ni IDs de otro usuario para asociar cuentas.
  Un desafío consume código único/temporal observado desde el mismo sujeto estable/contexto.
- Revisión del vendedor: POST /api/cabina/:liveId/claims/:id. accion aprobar/rechazar;
  aprobar exige verificacionIndependiente=true y evidencia de 20–500 caracteres. El cliente
  no puede crear pruebas ni resolver contradicciones de titularidad por sí mismo.
- Gestión tradicional: POST /api/cabina/:liveId/traditional/:id; accion cancelar/cobro y
  pagoRecibido=true para cobro. Solo vendedor propio y reservas válidas. Entregas usan Pedidos.
- Carrito: GET /api/carrito y POST /revisar, /confirmar, /cancelar bajo ese prefijo.
  Selección por vendedorId/reservaIds; precio/totales y transacciones son del servidor.
  Idempotencia no implica pago ejecutado. Respetar cotización y errores de concurrencia.
- OAuth: conservar TikTokLogin y TikTokLoginService: popup, comprobaciones de origen,
  secretos fuera de URLs/frontend y retorno validado a /catalogo/:vendedorId. Mantener login
  convencional; no convertir username en credencial ni tomar display_name como ID estable.
- Rutas DEV privadas siguen en loopback con filtros de origen/roles; ninguna mejora de
  presentación autoriza cambios de ngrok, gateway, MongoDB, administración o producción.

Servicios Angular relacionados: services/cabina.service.ts, buyer-live-link.service.ts,
carrito.service.ts, tiktok-login.service.ts y catalogo-publico.service.ts.
Pruebas existentes: cabina-eventos.spec.ts, buyer-live-link.spec.ts, compras-tienda.spec.ts,
vitrina-publica.spec.ts, pedidos.spec.ts y services/tiktok-login.service.spec.ts.

## Dependencias que requieren coordinación de lógica/API posterior

| Propuesta futura | Trabajo previo de Codex | Trabajo de Antigravity después de acordar contrato |
|---|---|---|
| Actualizar automáticamente compras tras revisión asistida, sin cerrar/reabrir el panel | Definir señal autorizada o polling acotado, expiración de sesión, idempotencia y limpieza; no ampliar acceso a coincidencias provisionales | Diseñar estado de espera y confirmación accesible con los datos autorizados |
| Mostrar etiqueta de confianza/origen detallada para auditoría del vínculo | Evaluar DTO sanitizado por rol; no entregar openId/Webcast IDs ni referencias privadas en la vitrina | Diseñar etiquetas a partir del DTO acordado, sin inferencias de propiedad |
| Paginación/búsqueda de historial comercial y revisión | Definir cursores/filtros y aislamiento; límites actuales no deben ocultarse o eludirse en cliente | Diseñar navegación y vacíos acordes con el contrato paginado |
| Mostrar plazos adicionales en líneas del carrito | Acordar campos de fecha y semántica para legado sin reclamableHasta; no fabricar fechas en frontend | Presentar fechas distintas y explicar ausencia de datos históricos |

Estas dependencias están documentadas, no implementadas ni iniciadas. Para cada cambio, acordar
alcance/API con Codex, implementar presentación con Antigravity y validar pruebas consumidoras,
accesibilidad, sesiones y permisos. No eliminar verificación de propiedad para simplificar la UX.

## Pendiente de procedencia gráfica antes de publicación

Antigravity debe resolver las tres fotografías de bienvenida y favicon enumerados en docs/seguridad/RECURSOS-GRAFICOS-PENDIENTES.md: acreditar derechos/atribuciones o proponer sustituciones propias/autorizadas. Conservar referencias válidas y verificar presentación tras sustituir. Pendiente, sin cambios visuales autorizados en este cierre.
