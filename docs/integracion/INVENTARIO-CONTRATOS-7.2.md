# Inventario: contratos internos y evolución cuantitativa — 7.2

## Autoridad y límites

`inventarioService` concentra las decisiones y escrituras de disponibilidad de piezas.
`Producto` sigue siendo el documento sobre el que compiten las asignaciones. Las
consultas a pedidos y solicitudes protegen coherencia y compatibilidad histórica;
no son otro saldo ni un segundo inventario. No se instala un conector externo.

Los contratos son internos. Las rutas comerciales existentes siguen autenticando
al actor y validando propiedad, comprador, rol, comprobantes y permisos de prueba.
Nunca recibir una sesión MongoDB, un filtro arbitrario o un vendedor autorizado
simplemente porque los proporcionó el frontend.

| Contrato | Resultado / condición |
|---|---|
| `consultar(productoId, vendedorId, session?)` | Estado derivado y 0/1 unidades disponibles; null si no pertenece al vendedor |
| `listarDisponibles(vendedorId)` | Lote de piezas publicables por disponibilidad, antes de aplicar política de catálogo |
| `buscarSolicitable(productoId)` | Lectura de producto público; rechaza ocupación; no consume stock |
| `reservarSolicitud(solicitud, session)` | Reserva condicional de una pieza para solicitud pendiente; repetición del mismo titular no descuenta otra vez |
| `asignarPedido(productoId, vendedorId, session, pedidoId)` | Ocupa una pieza libre para pedido preidentificado por backend |
| `liberarSolicitud(solicitud, session, motivo, corte?)` | Libera solo referencia exacta, con protección de pago/comprobante y validación del motivo |
| `liberarPedido(productoId, vendedorId, session, pedidoId)` | Libera solo pedido manual cancelado en esa transacción, sin otro titular; marca liberación única |
| `mantieneReserva(solicitud, session?)` | Comprueba el bloqueo antes de recibir/aprobar comprobante |
| `confirmarVenta(solicitud, pedido, session)` | Vincula pedido pagado a la misma pieza reservada, sin otra resta |
| `editar` / `eliminar` / `crearPieza` | Preservan compatibilidad de administración y rechazan cambios contradictorios |
| `transaccion(fn)` | Snapshot y escritura majority, sin fallback no transaccional |

Las primitivas de asignación/liberación forman parte de la transacción comercial:
el llamador debe guardar la solicitud o pedido y su transición en la **misma sesión**.
No exponerlas como acciones genéricas independientes. Para un pedido manual usar
`pedidoService`; para la vitrina usar `solicitudApartadoService`. Los futuros canales
deberán seguir esos agregados comerciales, no escribir modelos directamente.

## Flujos actuales

**Manual con producto:** autorizar vendedor/cliente/LIVE → generar ID interno de
pedido → validar y asignar pieza → crear pedido → commit. Fallar cualquier paso
revierte todo. La cancelación marca el pedido y libera su asignación en otra
transacción; no libera un producto reservado para otra solicitud/pedido.

**Vitrina:** crear solicitud pendiente no consume → vendedor confirma dentro de
política existente → reservar pieza y confirmar solicitud en transacción → conservar
durante revisión de comprobante → aprobar crea pedido pagado y confirma venta de
esa misma unidad. Vencer o cancelar solo libera si las protecciones lo permiten.

**TikTok/futuros conectores:** aún sin implementación. Una entrada normalizada deberá
identificar vendedor autorizado, producto resuelto, referencia de comprador/emisor,
origen e ID de evento si existe. La deduplicación comercial precederá a la reserva;
la disponibilidad será la misma que para manual/vitrina. Un canal no tiene permiso
para introducir un saldo o inventario paralelo.

## Catálogo completo, progresivo y oculto

Disponibilidad y visibilidad son decisiones diferentes. Después de consultar
disponibilidad se aplicará una política autorizada por vendedor/sesión:

- Completo: mostrar todo lo que permita la política, con disponibilidad real.
- Progresivo: publicar solo los productos habilitados por el vendedor.
- Oculto: omitir descubrimiento público; la resolución interna autorizada seguirá
  validando producto, vendedor y disponibilidad antes de aceptar solicitudes.

No se implementan las políticas en 7.2. Una pieza oculta no equivale a reservada,
ni un código conocido autoriza saltarse restricciones de publicación o compra.

## Propuesta posterior para cantidades — no implementada

1. Añadir un discriminador compatible: ausencia = `pieza`; nuevo tipo explícito
   `cuantitativo`. Ningún documento histórico se convierte por inferencia.
2. Para cuantitativos, acordar contadores enteros: `totales`, `reservadas`, `vendidas`.
   `disponibles = totales - reservadas - vendidas`, con invariantes no negativas y
   `reservadas + vendidas <= totales`. Definir si totales representa base acumulada
   ajustada; no mezclarlo con stock físico neto de ventas sin cambiar la ecuación.
3. Registrar ajustes/entradas/devoluciones mediante movimientos autorizados, con
   razón, actor, fecha y clave de idempotencia; jamás un saldo enviado por el cliente.
   Un movimiento sería evidencia de la misma autoridad, no un saldo alternativo.
4. Una reserva cuantitativa deberá registrar producto, vendedor, cantidad solicitada,
   cantidad efectivamente reservada, vencimiento, titular, operación e idempotencia.
   La venta convertirá reservadas en vendidas sin reducir disponibles dos veces.
5. Reservas parciales requieren aprobación comercial: no sustituir silenciosamente
   la cantidad solicitada por la disponible. Determinar cómo informa y acepta el comprador.
6. La reserva usará un update condicional de contadores, cantidad positiva entera y
   límite de disponibilidad, junto con solicitud/movimiento en una transacción.
   La liberación CAS marcará la reserva como liberada antes de restar reservadas,
   en la misma transacción. Replays no podrán restar de nuevo.
7. Ajustes negativos que vulneren reservas/ventas deben rechazarse o iniciar un
   procedimiento explícito de corrección, nunca producir existencias negativas.

### Migración propuesta

Inventariar manualmente cada producto que se decida convertir, aprobar existencias
iniciales y tratar asignaciones vigentes. No calcularlas desde nombres ni cantidades
de pedidos manuales históricos. Congelar escritores del producto durante la conversión,
guardar versión previa, crear movimiento inicial auditable y validar invariantes en
una transacción. Pilotar solo productos sintéticos, luego un conjunto expresamente
autorizado, con flag por tipo y pruebas de concurrencia/rollback/reinicio.

No borrar historial ni convertir todo el catálogo. Si el tipo antiguo no entiende
cantidades, una reversión debe deshabilitar esas escrituras y conservar datos para
reconciliación, sin reducir artificialmente a una unidad. Antes de implementar,
aprobar semántica de totales, ajustes, devoluciones, expiración parcial y pedidos con
múltiples líneas. Ninguno de esos cambios está aplicado en 7.2.
