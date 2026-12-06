# Incremento 7.2 — Inventario centralizado y disponibilidad comercial

Fecha: 29 de noviembre de 2026, America/Tegucigalpa.
Base: `bc1b9f2`. Rama: `codex/7.2-inventario-centralizado`.
Solo MIO-DEV; pendiente de revisión antes de fusionar este incremento.

## Revisión y consolidación de 7.1

Se revisaron el diff, modelos, índices, contratos, autenticación, autorización y
documentación de 7.1. No se identificaron bloqueos críticos dentro de ese alcance:

- La identidad permanente sigue siendo el usuario interno, no un username.
- Las claves externas son únicas por proveedor/namespace. La revocación conserva
  la titularidad; no libera identificadores para apropiación por otra cuenta.
- No hay rutas de login ficticio, proveedor real ni verificadores de prueba
  conectados al servidor. Los contratos internos fallan cerrados por defecto.
- El alta externa fija comprador, no acepta instrucciones de rol ni cuenta destino
  y no fusiona por correo, nickname o username.
- Se conservan JWT, sesiones persistentes, control de roles desde MongoDB,
  expiración y revocación. El estado de identidad se comprueba en sesiones externas.
- El cambio de índice de correo tiene ejecutor DEV explícito y conserva documentos.

Los límites pendientes de 7.1 siguen vigentes: no hay prueba oficial de
correspondencia Login Kit/Webcast, flujo de cuenta mixta ni autorización comercial
del conector. Esta revisión no acredita uso productivo de autenticación externa.

Conforme a la autorización, se consolidó **localmente por fast-forward** `bc1b9f2`
en `feature/tiktok-live-integration` y se creó desde allí la rama 7.2. La rama central
queda en ese commit de 7.1, no incluye aún este incremento. No se fusionó a main,
no hubo push ni despliegue. La regresión completa incluye nuevamente identidad 7.1.

## Diagnóstico: quién modificaba disponibilidad

| Punto anterior | Operación | Integración en 7.2 |
|---|---|---|
| `productoRepository` | Crear, editar estado/metadatos y eliminar producto | Delega a `inventarioService` |
| `pedidoRepository` / `pedidoService` | Apartar al crear pedido manual y liberar al cancelarlo | Asignación con ID de pedido y liberación central, dentro de la transacción comercial |
| `solicitudApartadoRepository` | Reservar al confirmar solicitud y liberar al cancelar | Adaptadores a los comandos centrales |
| `expiracionReservasRepository` | Liberar al vencer reserva/corrección | Comando central con el mismo corte temporal del proceso |
| `comprobanteService` | Verificar bloqueo y crear pedido pagado | Consulta central; aprobación vincula venta con el pedido en la misma transacción |
| `catalogoPublicoRepository` | Publicar activos sin referencia de reserva | Listado central, excluyendo también pedidos/reservas activas históricas |

No se introduce una colección alternativa de stock. Las escrituras comerciales de
`Producto` quedan en `backend/src/services/inventarioService.js`; repositorios
anteriores conservan adaptadores para evitar duplicar reglas. Las fixtures y tests
pueden crear estados históricos deliberadamente, fuera de los flujos de negocio.

La solicitud **pendiente** no consume una pieza: la confirmación del vendedor la
reserva. El precio o descripción de un pedido capturado sin `productoId` no
identifican stock; esos pedidos manuales siguen funcionando sin inferir inventario.

## Modelo compatible con piezas

Se conservan los estados persistidos de `Producto`: `activo`, `inactivo`, `apartado`.
No se añade un estado `vendido` ni se convierte masivamente el catálogo.

Campos opcionales y aditivos:

- `productos.asignacionPedidoId`: pedido que ocupa una pieza en operaciones nuevas.
  Los apartados conservan `reservaSolicitudId`. Una venta aprobada conserva esa
  referencia histórica y añade el pedido: es la misma unidad, no dos descuentos.
- `pedidos.inventarioLiberadoEn`: marca de liberación al cancelar un pedido manual.
  Se escribe dentro de la misma transacción, no durante una migración histórica.

La consulta central devuelve disponibilidad derivada:

| Resultado | Interpretación | Unidades disponibles |
|---|---|---|
| `disponible` | Activo, sin referencias ni operaciones activas que lo ocupen | 1 |
| `reservada` | Reserva activa o referencia de apartado | 0 |
| `asignada_pedido` | Pedido activo pendiente de pago | 0 |
| `vendida` | Pedido activo pagado | 0 |
| `inactiva` | Pieza inactiva sin pedido prioritario | 0 |
| `bloqueada_revision` | Apartado sin titular identificable o referencia de pedido inconsistente | 0 |

`vendida` es una proyección, no un nuevo estado persistido. Un vencimiento no
convierte un pedido pagado en disponible. Un dato histórico contradictorio se
excluye de disponibilidad sin corregir documentos automáticamente.

Las escrituras normales de productos rechazan cantidades/stock y referencias
internas enviadas por el cliente. Las piezas vinculadas a pedidos exigen cantidad 1.
Los pedidos de descripción libre conservan sus reglas anteriores.

## Integridad, transacciones e idempotencia

- Las mutaciones de asignación/liberación exigen una sesión MongoDB con transacción
  activa. No hay fallback a escrituras compensatorias si falta replica set.
- Las operaciones compiten mediante escrituras condicionales sobre el mismo
  documento `Producto`. El retry de MongoDB vuelve a leer y validar el estado.
- El pedido se preidentifica en backend, nunca con un ID elegido desde el body.
  La asignación y su creación se confirman o revierten juntas. El repositorio de
  pedidos también pasa por inventario si crea un pedido con pieza directamente.
- Reservar para el mismo ID de solicitud es un comando interno idempotente. La API
  existente sigue respondiendo conflicto si se intenta confirmar una solicitud ya
  confirmada; no cambia su contrato HTTP para fingir otra operación exitosa.
- Repetir el alta manual de una pieza ocupada responde 409, sin otra venta. No se
  implementó una clave general de idempotencia HTTP; se evaluará para canales externos.
- Cancelar solo libera la referencia correspondiente, verifica ausencia de otra
  asignación activa y marca el pedido cancelado. Una segunda cancelación HTTP da
  404; los replays no liberan una asignación posterior.
- Los pedidos históricos sin `asignacionPedidoId` se cancelan con comprobaciones
  conservadoras del pedido exacto, su estado cancelado y operaciones activas.
  Si no se puede liberar de forma coherente, se revierte toda la cancelación.
- La aprobación de comprobantes conserva su idempotencia previa y un único pedido
  por reserva. `confirmarVenta` añade la referencia, sin descontar de nuevo.
- Las consultas de catálogo son orientativas; toda escritura vuelve a validar
  disponibilidad en transacción, aunque el usuario vea un catálogo anterior.

El actor y vendedor de los futuros adaptadores deben proceder de la autorización
de MIO. Las primitivas de inventario no son endpoints públicos ni reemplazan los
controles de acceso de cada servicio comercial.

## Vencimientos y recuperación

Se conservan los plazos de 3/7 días, el alcance experimental de reservas y la política
actual de comprobantes: no se libera durante revisión/recepción, existe una ventana
de corrección tras rechazo y no se revierte un pago aprobado por vencimiento.

El corte temporal se transmite desde `expiracionReservasService` hasta el comando
central. Se corrigió una incompatibilidad detectada por la prueba de recepción
concurrente: comparar contra otra hora rompía el corte explícito de la operación.

Se probaron dos procesos reales de backend sucesivos sobre el mismo replica set:
la reserva persiste tras detener el primero; con un vencimiento de fixture ocurrido
durante la detención, el segundo recupera la disponibilidad al consultar el catálogo.
No se simuló MongoDB ni el reinicio; las fechas y datos comerciales sí son de prueba.

No se añade un scheduler: continúan el barrido al consultar y el comando existente
`reservas:expirar`. Sin proceso o tráfico que lo ejecute, una reserva puede seguir
materializada hasta el próximo barrido; el sistema no afirma disponibilidad mientras
la asignación permanezca. La operación automática en producción requiere diseño posterior.

## Pruebas y estado local

Resultados: [tests-7.2.json](docs/integracion/tests-7.2.json).
La suite nueva está en `backend/test/inventario-mongo.test.js`, ejecutada dentro del
replica set local exclusivo del wrapper de reservas. Incluye disponibilidad histórica,
reserva, ocupación, duplicados, última pieza, competencia manual/reserva, cancelación,
liberación única, vencimientos concurrentes, protección de venta/comprobante, rollback,
edición, aislamiento, cantidades inválidas y reinicio real de backend.

- Backend: 43 registros unitarios, 33 del runner Mongo/identidad/relaciones, 44 del
  runner interno de reservas/inventario y 28 de credenciales: **148 aprobados,
  0 fallos y 0 omitidos**. Incluyen contenedores y subpruebas; no son 148 escenarios
  comerciales independientes. La suite nueva aporta 18 subpruebas y un contenedor.
- Angular: **83/83**. Compilación aprobada; mismos ocho avisos CSS previos.
- Sin dependencias nuevas, actualizaciones forzadas ni cambios visuales.
- Verificación HTTP posterior al reinicio DEV: **8/8**, incluyendo pedido manual,
  reserva transaccional, aislamiento, catálogo y prevención de doble venta.
  Informe: [smoke-7.2.json](docs/integracion/smoke-7.2.json).
- MongoDB, transacciones y HTTP son reales locales. Compradores, canales y pagos
  son fixtures/simulación; **TikTok permanece deshabilitado**.

```powershell
cd D:\VANGUARDIA\MIO-DEV
npm run dev:start
npm run dev:status
npm run dev:test
npm run dev:smoke -- --increment=7.2
npm run dev:stop
```

Interfaz DEV: http://127.0.0.1:4207. Base exclusiva: `mio_pruebas_integracion7`,
replica set `mioDev7`, puerto 27207. El arranque conserva las guardas de instalación,
proxy/host y proveedores simulados de 7.0. Credenciales de fixtures: archivo privado
`.local/dev-access.json`, nunca compartido ni versionado. Los seis flags siguen apagados.

## Revisión, reversión y archivos

No requiere migración de documentos. Los campos opcionales se escriben solo al
operar. Una reversión debe detener escritores antes de cambiar de versión y conservar
las referencias nuevas; no borrarlas para liberar piezas. El código 7.1 no conoce
`asignacionPedidoId`, por lo que no se recomienda volver a sus escritores con
operaciones nuevas pendientes sin revisar los casos. No hay reversión destructiva.

Archivos principales: modelos `productos.js`/`pedidos.js`; nuevo `inventarioService.js`;
repositorios de producto, pedido, solicitud, expiración y catálogo; servicios de pedido,
producto, expiración y comprobante; suite nueva, wrappers y runners DEV. La prueba de
relaciones se adapta para preidentificar el pedido dentro de la transacción; no se
elimina el escenario. README y documentos enumeran contratos y propuesta cuantitativa.

Contratos y evolución: [INVENTARIO-CONTRATOS-7.2.md](docs/integracion/INVENTARIO-CONTRATOS-7.2.md).

## Decisiones pendientes para 7.3

1. Política final de reserva y corrección mientras se revisan comprobantes, incluyendo
   casos excepcionalmente prolongados. Se conserva la protección actual.
2. Diferenciar cancelación de un pedido manual pagado de un reembolso. Se mantiene
   el comportamiento anterior; no se implementan pagos ni devoluciones financieras.
3. Definir idempotencia por evento/canal y resultado de commit desconocido, sin
   asumir que todos los conectores tienen IDs o garantías de entrega equivalentes.
4. Conservar trazabilidad de cancelaciones: el flujo existente elimina algunas
   solicitudes canceladas; no se redefine su auditoría comercial en este incremento.
5. Resolver revisión de datos contradictorios históricos y apartados manuales sin
   titular. No inferir automáticamente reservas, compradores ni existencias.
6. Validar índices y rendimiento de los lookup de catálogo con volumen representativo.
   El listado evita consultas por pieza, pero no constituye una prueba de carga.
7. Aprobar el modelo cuantitativo, ajustes, devoluciones y migración por producto
   antes de aceptar cantidades mayores a uno.
8. Definir visibilidad de catálogo completo/progresivo/oculto como política separada
   y autorizada. No usar ocultamiento como mecanismo de reserva ni habilitación de venta.

MIO original, ambas POC, main y producción no se modifican. No se comienza 7.3.
