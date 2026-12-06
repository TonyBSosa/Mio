# Contratos comerciales — 7.3, preparación de 7.4 y 7.5

## Frontera de identidad

Actor = `req.usuario` después de JWT/sesión, estado de cuenta y rol. Nunca actor,
comprador, vendedor autorizado ni propietario enviados por frontend. Un vendedorId
de selección solo identifica un grupo: no lo autoriza.

Un emisor sin cuenta conserva su identidad de origen en el modelo de 7.1. Crear una
solicitud no lo autentica. Leer compras requiere vínculo verificado vigente del
contexto con el usuario global. No hay búsqueda por username/folio ni devolución
de candidatos. No se propaga titularidad a nuevos contextos usando nombres.

Los verificadores de pruebas solo se inyectan desde el runner privado. No existen
endpoints para autodeclarar una identidad o una asociación verificadas. Asistencia
manual futura deberá reusar asociaciones auditadas de 7.1, con evidencia independiente;
WhatsApp o un mensaje predefinido no prueba titularidad.

## HTTP disponible, detrás del flag

| Método y ruta | Entrada | Salida |
|---|---|---|
| `GET /api/carrito` | Bearer MIO, sin criterios de comprador | Grupos propios por vendedor, pendientes, reservas, histórico y totales en centavos |
| `POST /api/carrito/confirmar` | `{vendedorId, reservaIds}` | Confirmación única, líneas, total original/activo, estados, fecha, repetida, pagoGenerado=false |
| `POST /api/carrito/cancelar` | `{vendedorId, reservaIds}` | Cantidad modificada y referencias; cancelación repetida no libera otra vez |

Solo rol cliente, cuenta activa y sesiones persistentes actuales. Escrituras limitadas
a 1–50 IDs únicos y del mismo vendedor. Campos comerciales adicionales se rechazan.
GET ignora intentos de elegir otro comprador por query. Cache-Control no-store.
Flag apagado o entorno no aislado: 503; sin sesión: 401; rol ajeno: 403; selección
ajena/no disponible: 404; estado incompatible o conflicto: 409; payload inválido: 400.

Una respuesta de confirmación no es factura ni autorización de pago. El total original
es evidencia del acto de confirmación; el total activo y los estados informan cambios
posteriores. No se genera un Pedido por grupo ni se duplica una venta.

## Contratos internos de captura

`createSolicitudOrigenService().crear(datos, vendedorAutorizado)`:

```text
datos = { emisorId, productoId, liveId?, canalOrigen: manual | live, eventoId? }
```

No recibe precio, cantidad, cuenta destino, username elegido ni estado verificado.
El emisor/contexto ya debe existir desde una captura de confianza. El backend obtiene
username observado, producto, propietario y precio. El canal LIVE exige contexto
activo del vendedor. No hay endpoint de captura en este incremento.

Claves internas:

- Evento: hash proveedor/namespace/evento por vendedor; único persistente.
- Sujeto/producto activo: hash ID estable de emisor en su plataforma/namespace,
  vendedor y producto; impide duplicados activos aunque cambie username/contexto.
- Ninguna clave de deduplicación acredita titularidad ni se expone en DTOs.
- Sin evento estable no se promete deduplicación histórica perfecta; se rechaza
  ambigüedad y se conserva la protección de asignación única del inventario.

La aceptación y rechazo usan los servicios existentes de solicitudes. La aceptación
reserva mediante inventario en la misma transacción. Los eventos de captura externa,
aceptación/rechazo, confirmación y cancelación se auditan.

## Integración propuesta con Cabina — 7.4, no implementada

1. Adaptador recibe comentario normalizado con origen, ID estable de evento/emisor
   cuando estén disponibles, username observado, texto, fecha de recepción y contexto.
   No registra espectadores pasivos como compradores ni archiva todo el chat comercial.
2. Detector determinista resuelve intención, consulta/negación, producto y ambigüedad.
   El producto destacado solo propone una selección; no prueba una compra.
3. Resolver autorización vendedor/sesión, producto, contexto y deduplicación antes
   de invocar el contrato de solicitud. No confiar en IDs de vendedor del socket.
4. Pendientes y aceptación/rechazo se distribuyen solo a la Cabina dueña del negocio.
5. Destacar producto es metadato de presentación de la sesión, no una reserva.
6. Consultar disponibilidad siempre por la autoridad 7.2; no mantener stock del conector.
7. Eventos comerciales solo después de commit. Contrato futuro:

```text
{ eventId, schemaVersion, type, vendedorId, entidadId, occurredAt, revision }
type = solicitud.creada | solicitud.rechazada | reserva.aceptada |
       reserva.cancelada | reserva.expirada | comprador.confirmo | pago.aprobado
```

No publicar desde un callback que MongoDB puede reintentar. Diseñar una outbox
transaccional y consumidores idempotentes antes de prometer entrega durable. La
auditoría actual no es un publicador ni una outbox despachada. Las salas/autorización,
límites de cola y reconciliación tras reconnect deberán probarse en 7.4.

El proveedor externo queda detrás del adaptador. No se investigan ni sustituyen
conectores en 7.3. Captura real/comercial continúa bloqueada por licencia y condiciones.

## Integración propuesta con vitrina — 7.5, no implementada

- Reusar una sola vitrina y sesión MIO. Consultar compras mediante GET carrito,
  no mediante username escrito, folio o token de vendedor.
- Separar visualmente bolsa sin reserva, solicitud pendiente, reserva real,
  confirmada por comprador, comprobante, pago y entrega.
- Selección y total mostrados pueden ser orientativos; el backend decide importes,
  propiedad, vencimiento y resultado final.
- Confirmar por vendedor, permitir cancelación autorizada y refrescar tras conflicto.
  Mostrar vencimiento individual aunque se confirme un conjunto.
- Asistencia: referencia de caso y vendedor; no incluir IDs externos, candidatos,
  secretos ni reservas de terceros en URL de WhatsApp o parámetros públicos.
- Catálogo completo/progresivo/oculto: política autorizada separada. Ocultar no
  reserva y conocer un código no autoriza saltarse políticas de publicación/compra.
- Una respuesta de confirmación repetida no reabre cancelaciones o vencimientos.
- Un comprobante para varias líneas no está disponible; se conserva por pieza hasta 8.

No se modifica MIO-Buyer-Experience ni se copia su store local de precios/stock/autenticación.

## Decisiones pendientes de pagos/vencimientos

La política actual protege comprobantes recibidos/en revisión; un rechazo permite
la corrección existente de 24 horas y el segundo puede vencer. Confirmar comprador
no modifica fechas. Deben aprobarse suspensión, máximo de revisión, alertas y qué
hacer si existe una transferencia real antes de liberar stock.

Alternativas: protección hasta revisión con escalamiento manual; revisión con plazo
adicional acotado; o plazo original con conciliación obligatoria. Definir también
si un rechazo conserva tiempo restante o inicia otra ventana. No implementar una
alternativa por conveniencia técnica ni tratar un timeout como rechazo de pago.
