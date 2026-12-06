# Plan 7.4 — Cabina Live integrada (pendiente de autorización)

7.3 incorpora contratos y backend de reservas/carrito. No inicia esta etapa.

## Secuencia propuesta

1. Revisar y consolidar 7.3 antes de crear rama secundaria desde la central.
2. Adaptador de eventos simulados dentro del entorno aislado; límites de cola y
   autorización por vendedor/sesión. Reusar la única Cabina, sin panel comercial paralelo.
3. Extraer/adaptar el detector determinista validado en la POC con casos de pregunta,
   negación, código, ambigüedad, producto destacado y deduplicación. No copiar su stock.
4. Conectar solicitudOrigenService con el contexto/emisor de confianza y resolver
   aceptación/rechazo mediante servicios existentes y el inventario central.
5. Mostrar pendientes, disponibilidad y reservas del negocio. Agregar selección del
   producto presentado separada de reservas y de las políticas de publicación.
6. Definir outbox/post-commit, eventos versionados, salas privadas, reconnect y
   reconciliación; no emitir eventos dentro de callbacks transaccionales reintentables.
7. Pruebas de aislamiento, duplicados, concurrencia con pedido manual, cancelación,
   vencimiento, flags, rollback, caídas y liberación de recursos.
8. Documentar ensayo simulado y mantener el proveedor real bloqueado. Cualquier
   prueba real requiere autorización posterior y resolver licencia/condiciones.

## Archivos a evaluar

- `frontend/src/app/pages/live-activo/` y servicios de solicitudes/productos/pedidos.
- `backend/src/services/solicitudOrigenService.js`, `solicitudApartadoService.js`,
  `inventarioService.js` y límites/contratos del adaptador.
- Rutas y middleware de autorización; transporte de eventos y modelo de contexto LIVE.
- Auditoría y posible outbox; pruebas HTTP/socket/DOM de la Cabina existente.

La recuperación del comprador y rediseño de vitrina corresponden a 7.5. Login Kit
real, verificación comercial, conector real, políticas definitivas de revisión y
comprobante agrupado no se activan implícitamente por implementar la Cabina.

## Bloqueos y decisiones

- Aprobar política de identidad entre contextos y revocación global. Actualmente se
  exige vínculo verificado por contexto; no propagarlo por username.
- Resolver licencia/uso comercial del conector y condiciones del proveedor antes
  de cualquier integración comercial real.
- Aprobar retención, paginación y límites por vendedor. El backend 7.3 falla cerrado
  si excede sus límites, sin borrar historial.
- Aprobar pagos/vencimiento de revisión y tratamiento de cancelaciones de pagos
  existentes; no convertir confirmación de comprador en cobro.
- Definir política completo/progresivo/oculto independiente de stock y de visibilidad.
- Ensayo controlado del flujo completo con un vendedor real aún pendiente; las
  pruebas privadas de 7.3 no son evidencia de TikTok ni de identidad oficial.

No push, despliegue o integración productiva sin autorización correspondiente.
