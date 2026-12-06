# Incremento 7.3 — Reservas y carrito acumulativo

Fecha local: 29 de noviembre de 2026 (America/Tegucigalpa).
Base aprobada: `5d16544`. Rama: `codex/7.3-reservas-carrito`.
Trabajo exclusivo en MIO-DEV, pendiente de revisión antes de fusionar este incremento.

## Revisión y consolidación de 7.2

Se revisaron el servicio de inventario, sus adaptadores, el diff, `INCREMENTO-7.2.md`
y `INVENTARIO-CONTRATOS-7.2.md`. No se encontraron bloqueos críticos dentro de su
alcance. Las escrituras de disponibilidad de productos están centralizadas; los
pedidos manuales, apartados, vencimientos y comprobantes usan esa autoridad y
conservan las transacciones. Las consultas preliminares no sustituyen al CAS final.

Se consolidó **localmente por fast-forward** `5d16544` en
`feature/tiktok-live-integration`, y desde allí se creó esta rama. La central sigue
en 7.2; 7.3 no está fusionado. Main sigue fuera del trabajo. No push ni despliegue.

Se consultó el incremento 6 de la POC como referencia, sin modificarlo ni copiar
su almacén documental, autenticación ficticia, inventario o modelos experimentales.
Se reutilizaron las ideas de captura sin cuenta, agrupación por vendedor, snapshots
y deduplicación. **No se copió su regla de eliminar vencimiento al confirmar**:
en MIO las reservas confirmadas por el comprador siguen venciendo.

## Arquitectura y decisiones compatibles

- `SolicitudApartado` sigue representando solicitud y reserva. `confirmada` sigue
  significando aceptada/reservada por el vendedor, con plazo 3/7 días desde aceptación.
- El titular es un comprador MIO **o** un emisor externo, nunca dos titulares a la vez.
  El emisor no crea automáticamente usuario, contacto de vendedor ni credenciales.
- `buyerOwnershipService` resuelve la propiedad de reservas externas mediante el
  vínculo vigente y verificado del emisor, limitado al vendedor de ese contexto.
  No utiliza username, nickname, email, folio ni hashes de deduplicación como prueba.
- `carritoService` es una proyección de las reservas existentes. No tiene un saldo
  propio de inventario ni copia productos para reservarlos por otra vía.
- `ConfirmacionCompra` guarda el acto del comprador de confirmar un conjunto y sus
  importes originales. **No es un segundo Pedido, una venta ni un cobro**.
- Los Pedidos actuales siguen siendo por pieza y los históricos no se transforman.
  Aprobar el comprobante por pieza crea el Pedido pagado mediante el flujo existente.
  La referencia opcional `confirmacionCompraId` permite relacionarlo con el conjunto.
- Los reportes siguen consultando Pedidos. Confirmar el carrito no añade una venta,
  un pedido manual, un pago ni una entrega a esas estadísticas.

Así se implementa confirmación acumulativa sin introducir una migración incompatible
de Pedido a múltiples líneas. Un comprobante para varias piezas se difiere al incremento 8.

## Evolución de modelos

| Modelo | Cambios aditivos |
|---|---|
| `SolicitudApartado` | Comprador condicional; emisor, contexto LIVE, username observado, canal, claves privadas de deduplicación, fecha/ID de confirmación del comprador y cancelación |
| `Pedido` | Referencia opcional a la confirmación del comprador; sin cambiar importes, pago, entrega ni estructura de líneas histórica |
| `ConfirmacionCompra` | Comprador, vendedor, conjunto único, referencias a reservas, cantidades 1, precios/total en centavos y fecha |
| `AuditoriaComercial` | Captura, aceptación/rechazo externos, confirmación y cancelación, actor, vendedor, entidades y fecha |

Se conserva `reservaSolicitudId`/`asignacionPedidoId` del inventario 7.2. No se
añaden cantidades generales a Producto ni otra colección de stock.

Los índices únicos antiguos de comprador/producto trataban todos los compradores
ausentes como null. Se sustituyen por versiones parciales para compradores con
ObjectId. Se añaden claves únicas para evento por vendedor y sujeto/producto activo.
Las claves de sujeto/evento son hashes de deduplicación privados: **no acreditan identidad**.
No se conserva texto del comentario ni el ID bruto del evento en estas solicitudes.

La preparación explícita de índices solo en DEV:

```powershell
cd D:\VANGUARDIA\MIO-DEV
npm run dev:reservation-indexes
```

Valida URI, replica set, dbpath y marca de propiedad mediante las guardas de 7.0;
revisa la definición de los índices antiguos, construye primero los nuevos y luego
retira únicamente las cuatro restricciones reemplazadas. No usa `syncIndexes`,
no borra colecciones ni reescribe solicitudes. Ejecución real en DEV: **4 índices
sustituidos y 0 documentos modificados**. La suite comprueba idempotencia, igualdad
completa de un documento histórico y mantenimiento de unicidad de compradores.

## Captura y aceptación sin registro

`solicitudOrigenService` recibe referencias internas a producto, emisor y LIVE,
canal manual/LIVE e ID de evento opcional. Comprueba vendedor activo y autorizado,
propiedad del emisor, contexto de transmisión y disponibilidad central. Lee nombre,
username, precio y vendedor desde MongoDB; rechaza precios, propietarios o estados
adicionales enviados en el payload.

La solicitud conserva producto, vendedor, transmisión, emisor, username observado,
fecha, canal y estado. La aceptación reutiliza `solicitudApartadoService` y el
inventario de 7.2. El precio confirmado y el vencimiento nacen en esa transacción.
Rechazos externos conservan historial y deduplicación del evento. Los rechazos
históricos convencionales mantienen su comportamiento anterior.

No existe una ruta HTTP de captura ni de identidad simulada. El motor que resolverá
comentarios y códigos se conectará en 7.4; no se desarrolla otro detector ahora.
Sin ID de evento se conserva unicidad del sujeto/producto activo, pero no se promete
exactamente una solicitud durante toda la historia. Un reintento contradictorio
falla con 409 y no cambia el producto ni la titularidad originales.

## Recuperación y seguridad

La reserva externa conserva `emisorId`; no se le asigna un comprador ficticio ni se
reescribe con un comprador basándose en un nombre. Para verla se requiere una
asociación previa `linked`, no revocada, con método verificado y fecha de evidencia.
Cada contexto debe estar verificado; no se propaga automáticamente un vínculo a
otro LIVE por username ni se utiliza la tabla global de titularidad como sustituto
de una política de revocación de contextos.

Las operaciones agrupadas bloquean en transacción la cuenta y los emisores vigentes.
Una revocación concurrente produce orden serializable o rechazo/reintento; después
de revocar no se recuperan esas reservas. La prueba de concurrencia cubre este caso.
La asistencia/verificación manual se mantiene en los contratos internos auditados
de 7.1; no se implementa un verificador humano automático ni una ruta de autodeclaración.

Las lecturas y cancelaciones existentes, así como comprobantes, entienden esta
propiedad mediante el servicio común. La aprobación de un comprobante externo
resuelve al comprador verificado antes de crear su contacto por vendedor. Se probó
con almacenamiento simulado que se crea un solo pedido pagado y que el reporte
suma su importe una vez.

Los DTOs nuevos y los de solicitudes ocultan IDs del emisor y claves de deduplicación.
Open ID, Union ID y Webcast ID no se entregan al frontend. Los IDs comerciales de
reservas/productos no sustituyen autorización. Cualquier selección ajena, aunque
contenga IDs válidos, se rechaza sin exponer candidatos.

## Carrito y confirmación conjunta

El comprador autenticado consulta grupos por vendedor. Cada grupo distingue:

- Solicitudes pendientes: todavía no reservan; no entran en totales activos.
- Reservas activas: una unidad por pieza, precio fijado, vencimiento individual y etapa.
- Histórico: canceladas, vencidas, rechazadas y pagadas, fuera del total activo.

Los importes se calculan en backend como enteros en centavos HNL. No se aceptan
precios, cantidades, comprador ni estados en confirmación/cancelación. Una precisión
histórica no representable en centavos falla cerrada para revisión, sin redondear
silenciosamente una reserva. No se implementa multimoneda, envío ni descuentos.

La confirmación de 1–50 reservas exige un mismo vendedor, titularidad actual, reserva
vigente y sin pago/comprobante ni otra confirmación. Comprueba todos los elementos
y guarda grupo, referencias y auditoría en una transacción. Un fallo revierte todo.
El conjunto normalizado es único por comprador/vendedor: repetirlo, incluso con otro
orden de IDs o concurrentemente, devuelve la misma confirmación. Conjuntos que se
superponen no generan grupos parciales. No se vuelve a escribir disponibilidad.

La respuesta diferencia el total original de la confirmación de su total actualmente
activo y muestra los estados actuales. Repetir una confirmación antigua no reactiva
reservas canceladas, vencidas o pagadas. `pagoGenerado: false` describe la operación;
el estado de pago actual procede de la reserva/comprobante/pedido.

Las cancelaciones parciales o totales son transaccionales. Conservan estado
`cancelada`, auditoría y referencias históricas del grupo. Solo liberan las reservas
permitidas por las protecciones existentes; repetir cancelación no libera de nuevo.
La ruta antigua delega al carrito para reservas externas o ya agrupadas, evitando
eliminar ese historial. Las demás cancelaciones históricas conservan sus reglas.

## Estados y vencimientos

| Concepto | Representación existente o aditiva |
|---|---|
| Solicitud pendiente | `estado: pendiente` |
| Rechazo del vendedor | `rechazada`; historial retenido para captura externa |
| Aceptación/reserva | `confirmada`, `confirmadoEn`, `venceEn` |
| Confirmación del comprador | `compradorConfirmadoEn` + grupo; no cambia a pagada |
| Pendiente de pago | Etapa derivada de reserva confirmada por comprador, sin pago |
| Comprobante/rechazo | `comprobante_en_revision` / `comprobante_rechazado` existentes |
| Pago aprobado | `pagada` y Pedido pagado existente |
| Entrega | Estados/plan del Pedido existente |
| Cancelación/vencimiento | `cancelada` / `expirada` |

**Confirmar no elimina ni reinicia el vencimiento.** Se mantiene la configuración
actual por vendedor de 3/7 días. Continúan las protecciones de revisión, recepción,
corrección y pago. No se decide otra política sin aprobación.

Alternativas para aprobación futura: (A) protección durante revisión hasta decisión
del vendedor, comportamiento actual con riesgo de retención prolongada; (B) plazo
adicional acotado de revisión, con alertas y resolución manual al vencer; (C) conservar
plazo original, con riesgo de liberar una pieza cuyo pago ya se realizó. Un rechazo
podría reactivar el tiempo restante o abrir un plazo de corrección, decisión aún no
tomada. En 7.3 se conserva la ventana actual de una corrección de 24 h y la protección
de en revisión. El comprobante único para un grupo queda para 8.

## Demostración y validación

```powershell
npm run dev:demo:carrito
npm run dev:test
npm run dev:smoke -- --increment=7.3
```

La demostración crea un replica set efímero propio en 27182, con fixtures independientes,
dos productos y dos LIVE ficticios sucesivos del mismo vendedor. Acepta sin cuenta,
autentica/vincula mediante adaptadores privados de prueba, recupera y confirma por
L 1,000.00, finaliza el LIVE y reinicia otro proceso real de backend. No necesita GUI,
credenciales reales ni cambios en `.env.dev`. No toca las POC ni la base DEV comercial.

Evidencias agregadas sin identidades sensibles:

- [demo-7.3.json](docs/integracion/demo-7.3.json): demostración simulada sobre Mongo/HTTP reales.
- [tests-7.3.json](docs/integracion/tests-7.3.json): regresión completa y conteos finales.
- [smoke-7.3.json](docs/integracion/smoke-7.3.json): HTTP del servidor compartido DEV.

La suite nueva comprueba identidad, aislamiento, flags, deduplicación, snapshots,
totales, acumulación, concurrencia, cancelaciones, vencimiento, rollback de grupos,
revocación concurrente, reinicio, comprobante por pieza y reportes sin doble venta.
No se presentan estos resultados como una conexión real a TikTok.

Resultado final: **172 registros backend aprobados, 0 fallidos y 0 omitidos**:
43 unitarios, 33 del runner Mongo/identidad/relaciones, 68 del runner interno
reservas/inventario/carrito y 28 de credenciales. Incluyen contenedores y subpruebas,
no son 172 escenarios comerciales independientes. La suite nueva agrega 23
subpruebas y su contenedor. Angular: **83/83**; compilación correcta con los mismos
ocho avisos CSS previos. No se añadieron dependencias ni se forzaron actualizaciones.

En el servidor DEV compartido se verifican los ocho controles HTTP previos y uno
adicional: el carrito nuevo permanece deshabilitado aun con sesión válida. El flujo
habilitado se prueba por HTTP y MongoDB reales exclusivamente dentro del runner
privado, con identidad/LIVE/almacenamiento de prueba.

## Ejecución local y flags

```powershell
cd D:\VANGUARDIA\MIO-DEV
npm run dev:start
npm run dev:status
npm run dev:stop
```

URL: http://127.0.0.1:4207. API loopback 3007 y MongoDB exclusivo 27207, replica set
`mioDev7`. Se conserva el perfil de instalación `MIO-DEV-7.0` y sus credenciales de
fixtures privadas. Los seis flags siguen apagados en ese servidor.

`BUYER_CART_ENABLED` controla carrito y recuperación externa. Captura/aceptación
externa exige además `LIVE_PURCHASE_DETECTION_ENABLED`, modo `simulated`, entorno
de pruebas y vendedor autorizado. El runner privado habilita solo lo necesario en
su proceso/BD efímeros. OAuth y vinculación comercial experimental no se habilitan.
La UI existente continúa funcionando; no hay rediseño ni nuevo frontend de laboratorio.

## Archivos, límites y reversión

Modelos: `solicitudApartado.js`, `pedidos.js`, nuevos `confirmacionCompra.js` y
`auditoriaComercial.js`. Servicios nuevos: `carritoService.js`, `solicitudOrigenService.js`,
`buyerOwnershipService.js`, `reservationIndexes.js`. Se adaptan solicitudes,
comprobantes, repositorio de solicitudes y se añade `carritoRoutes.js` a Express.
Scripts: preparación de índices, demo privada, runner y smoke. Nueva suite
`carrito-mongo.test.js`; la prueba del índice existente se actualiza al discriminador
de comprador y se conserva su comprobación de espera antes de escribir.

Límites explícitos: 50 reservas por escritura conjunta, 500 solicitudes por vista,
200 contextos de identidad y 100 reservas externas por barrido. No se borra historial
para cumplir límites; una consulta excesiva falla cerrada. Paginación, rendimiento,
retención, cola/outbox y transporte de eventos quedan pendientes.

No se reescriben compradores históricos ni reservas al vincular identidad. No hay
migración destructiva. Para revertir, apagar flags y detener escritores; conservar
colecciones/campos e índices nuevos. No reinstalar índices antiguos que vuelvan a
mezclar emisores null ni ejecutar versiones antiguas para editar registros externos.

Contratos: [CONTRATOS-COMERCIALES-7.3.md](docs/integracion/CONTRATOS-COMERCIALES-7.3.md).
Siguiente etapa pendiente: [PLAN-7.4.md](docs/integracion/PLAN-7.4.md).
No comienza 7.4. Sin cambios en MIO original, POC, main, producción o proveedores.
