const mongoose = require('mongoose');
const Producto = require('../models/productos');
const Pedido = require('../models/pedidos');
const Solicitud = require('../models/solicitudApartado');
const Comprobante = require('../models/comprobante');
const reloj = require('./reloj');
const error = (status, mensaje) => Object.assign(new Error(mensaje), { status, mensaje });
const conectado = () => { if (mongoose.connection.readyState !== 1) throw error(503, 'MongoDB no esta conectado'); };
const enTransaccion = session => {
  conectado();
  if (!session?.inTransaction()) throw error(503, 'El inventario requiere una transaccion activa');
};
const referencia = value => {
  if (!mongoose.isObjectIdOrHexString(value)) throw error(400, 'Referencia de inventario invalida');
  return value;
};
const clave = (productoId, vendedorId) => ({ _id: referencia(productoId), vendedorId: referencia(vendedorId) });
const filtroDisponible = vendedorId => ({ vendedorId, estado: 'activo', reservaSolicitudId: null, asignacionPedidoId: null });
const transaccion = fn => {
  conectado(); return mongoose.connection.transaction(fn,
    { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } });
};
const tienePedido = (productoId, vendedorId, session) => Pedido.exists({ productoId, vendedorId, canceladoEn: null }).session(session || null);
const reservaActiva = (productoId, vendedorId, session, excluir) => Solicitud.exists({ productoId, vendedorId,
  estado: { $in: ['confirmada', 'comprobante_en_revision', 'comprobante_rechazado', 'pagada'] },
  ...(excluir ? { _id: { $ne: excluir } } : {}) }).session(session || null);
function disponibilidadDe(producto, pedido, reserva) {
  let disponibilidad = 'disponible';
  if (pedido) disponibilidad = pedido.estadoPago === 'pagado' ? 'vendida' : 'asignada_pedido';
  else if (producto.asignacionPedidoId) disponibilidad = 'bloqueada_revision';
  else if (producto.estado === 'inactivo') disponibilidad = 'inactiva';
  else if (producto.reservaSolicitudId || reserva) disponibilidad = 'reservada';
  else if (producto.estado !== 'activo') disponibilidad = 'bloqueada_revision';
  return disponibilidad;
}
async function consultar(productoId, vendedorId, session) {
  conectado();
  const producto = await Producto.findOne(clave(productoId, vendedorId)).session(session || null).lean();
  if (!producto) return null;
  const pedido = await Pedido.findOne({ productoId, vendedorId, canceladoEn: null }).session(session || null).lean();
  const reserva = await reservaActiva(productoId, vendedorId, session);
  const disponibilidad = disponibilidadDe(producto, pedido, reserva);
  return { producto, disponibilidad, disponible: disponibilidad === 'disponible', unidadesDisponibles: disponibilidad === 'disponible' ? 1 : 0 };
}
async function buscarSolicitable(productoId) {
  conectado();
  const producto = await Producto.findById(referencia(productoId)).lean();
  if (!producto) return null;
  const estado = await consultar(productoId, producto.vendedorId);
  if (!estado.disponible) throw error(409, 'El producto ya no esta disponible');
  return producto;
}
async function reservarSolicitud(solicitud, session) {
  enTransaccion(session);
  const key = clave(solicitud.productoId, solicitud.vendedorId);
  if (await tienePedido(key._id, key.vendedorId, session) || await reservaActiva(key._id, key.vendedorId, session, solicitud._id)) return null;
  const propia = await Producto.findOne({ ...key, estado: 'apartado', reservaSolicitudId: referencia(solicitud._id), asignacionPedidoId: null }).session(session);
  if (propia) return propia; // Repetición del mismo comando: no consumir otra unidad.
  if (!await Solicitud.exists({ _id: solicitud._id, productoId: key._id, vendedorId: key.vendedorId, estado: 'pendiente' }).session(session)) return null;
  return Producto.findOneAndUpdate({ ...key, ...filtroDisponible(key.vendedorId) },
    { $set: { estado: 'apartado', reservaSolicitudId: solicitud._id } }, { session, returnDocument: 'after', runValidators: true });
}
async function liberarSolicitud(solicitud, session, motivo = 'cancelacion', corte = reloj.ahora()) {
  enTransaccion(session);
  if (!['cancelacion', 'vencimiento'].includes(motivo)) throw error(400, 'Motivo de liberacion invalido');
  const key = clave(solicitud.productoId, solicitud.vendedorId);
  if (await tienePedido(key._id, key.vendedorId, session)) return null;
  const actual = await Solicitud.findOne({ _id: referencia(solicitud._id), productoId: key._id, vendedorId: key.vendedorId }).session(session).lean();
  if (!actual || actual.pedidoId || actual.comprobanteRecibidoEn) return null;
  if (motivo === 'cancelacion' && (actual.estado !== 'confirmada' || actual.comprobanteActualId ||
      await Comprobante.exists({ reservaId: actual._id, estado: { $in: ['en_revision', 'aprobado', 'rechazado'] } }).session(session))) return null;
  if (motivo === 'vencimiento') {
    const limite = actual.estado === 'confirmada' ? actual.venceEn : actual.estado === 'comprobante_rechazado' ? actual.corregirHasta : null;
    if (!(require('./reservasPruebaPolicy').esEntornoPruebasAislado()
      ? actual.esPrueba : (require('./comercioPolicy').canManage(actual) || (require('../config/liveObservationConfig').reservationsReady() && require('../config/liveObservationConfig').managed(actual)))) || !limite || new Date(limite) > corte ||
        await Comprobante.exists({ reservaId: actual._id, estado: { $in: ['en_revision', 'aprobado'] } }).session(session)) return null;
  }
  return Producto.findOneAndUpdate({ ...key, estado: 'apartado', reservaSolicitudId: actual._id, asignacionPedidoId: null },
    { $set: { estado: 'activo' }, $unset: { reservaSolicitudId: '' } }, { session, returnDocument: 'after', runValidators: true });
}
async function asignarPedido(productoId, vendedorId, session, pedidoId) {
  conectado();
  const key = clave(productoId, vendedorId);
  const producto = await Producto.findOne(key).session(session || null);
  if (!producto || producto.reservaSolicitudId || (producto.estado !== 'activo' && String(producto.asignacionPedidoId) !== String(pedidoId))) return null;
  enTransaccion(session); referencia(pedidoId);
  if (await tienePedido(productoId, vendedorId, session) || await reservaActiva(productoId, vendedorId, session)) return null;
  if (producto.estado === 'apartado' && String(producto.asignacionPedidoId) === String(pedidoId)) return producto;
  return Producto.findOneAndUpdate({ ...key, ...filtroDisponible(vendedorId) },
    { $set: { estado: 'apartado', asignacionPedidoId: pedidoId } }, { session, returnDocument: 'after', runValidators: true });
}
async function liberarPedido(productoId, vendedorId, session, pedidoId) {
  conectado();
  const key = clave(productoId, vendedorId);
  const producto = await Producto.findOne(key).session(session || null);
  if (!producto || producto.estado !== 'apartado' || producto.reservaSolicitudId) return null;
  enTransaccion(session); referencia(pedidoId);
  if (producto.asignacionPedidoId && String(producto.asignacionPedidoId) !== String(pedidoId)) return null;
  if (await tienePedido(productoId, vendedorId, session) || await reservaActiva(productoId, vendedorId, session)) return null;
  // El pedido ya debe estar cancelado EN ESTA transacción. La marca evita replays
  // contra una asignación posterior, incluidos documentos históricos sin referencia.
  const cancelado = await Pedido.findOneAndUpdate({ _id: pedidoId, productoId, vendedorId,
    canceladoEn: { $ne: null }, reservaSolicitudId: null, inventarioLiberadoEn: null },
  { $set: { inventarioLiberadoEn: reloj.ahora() } }, { session, returnDocument: 'after' });
  if (!cancelado) return null;
  return Producto.findOneAndUpdate({ ...key, estado: 'apartado', reservaSolicitudId: null,
    asignacionPedidoId: producto.asignacionPedidoId || null },
  { $set: { estado: 'activo' }, $unset: { asignacionPedidoId: '' } }, { session, returnDocument: 'after', runValidators: true });
}
const mantieneReserva = (solicitud, session) => Producto.exists({ ...clave(solicitud.productoId, solicitud.vendedorId),
  estado: 'apartado', reservaSolicitudId: referencia(solicitud._id), asignacionPedidoId: null }).session(session || null);
async function confirmarVenta(solicitud, pedido, session) {
  enTransaccion(session);
  const key = clave(solicitud.productoId, solicitud.vendedorId);
  if (!await Pedido.exists({ _id: referencia(pedido._id), productoId: key._id, vendedorId: key.vendedorId,
    reservaSolicitudId: solicitud._id, estadoPago: 'pagado', canceladoEn: null }).session(session)) throw error(409, 'Venta sin pedido confirmado');
  if (await Pedido.exists({ _id: { $ne: pedido._id }, productoId: key._id, vendedorId: key.vendedorId, canceladoEn: null }).session(session))
    throw error(409, 'La pieza tiene otro pedido activo; requiere revision');
  const pieza = await Producto.findOneAndUpdate({ ...key, estado: 'apartado', reservaSolicitudId: solicitud._id,
    $or: [{ asignacionPedidoId: null }, { asignacionPedidoId: pedido._id }] },
  { $set: { asignacionPedidoId: pedido._id } }, { session, returnDocument: 'after' });
  if (!pieza) throw error(409, 'La venta perdio su asignacion de inventario');
  return pieza;
}
async function editar(productoId, vendedorId, data) {
  for (const field of Object.keys(data)) if (!['nombre', 'descripcion', 'categoria', 'foto', 'precio', 'codigo', 'estado'].includes(field))
    throw error(400, 'Campo de inventario no modificable');
  return transaccion(async session => {
    const key = clave(productoId, vendedorId);
    const producto = await Producto.findOneAndUpdate({ ...key, reservaSolicitudId: null }, { $inc: { __v: 1 } }, { session, returnDocument: 'after' });
    if (!producto) return null;
    if (data.estado !== undefined && (producto.asignacionPedidoId || await tienePedido(productoId, vendedorId, session) || await reservaActiva(productoId, vendedorId, session)))
      throw error(409, 'No se puede cambiar la disponibilidad de una pieza asignada');
    return Producto.findOneAndUpdate({ ...key, reservaSolicitudId: null }, { $set: data }, { session, returnDocument: 'after', runValidators: true });
  });
}
const crearPieza = data => Producto.create(data);
const eliminar = (productoId, vendedorId) => transaccion(async session => {
  const key = { ...clave(productoId, vendedorId), reservaSolicitudId: null, asignacionPedidoId: null };
  const producto = await Producto.findOneAndUpdate(key, { $inc: { __v: 1 } }, { session, returnDocument: 'after' });
  if (!producto) return null;
  if (await Pedido.exists({ productoId, vendedorId }).session(session) || await reservaActiva(productoId, vendedorId, session))
    throw error(409, 'No se puede eliminar una pieza con asignaciones comerciales');
  return Producto.findOneAndDelete(key, { session });
});
// Listado en lote, sin N consultas por producto. El catálogo aplica después su
// política de presentación; ocultar/mostrar no modifica la disponibilidad.
const listarDisponibles = vendedorId => {
  conectado(); referencia(vendedorId);
  return Producto.aggregate([
    { $match: filtroDisponible(new mongoose.Types.ObjectId(String(vendedorId))) },
    { $lookup: { from: 'pedidos', let: { pieza: '$_id', vendedor: '$vendedorId' }, pipeline: [
      { $match: { canceladoEn: null, $expr: { $and: [{ $eq: ['$productoId', '$$pieza'] }, { $eq: ['$vendedorId', '$$vendedor'] }] } } }, { $limit: 1 },
    ], as: '_pedidos' } },
    { $lookup: { from: 'solicitudes_apartado', let: { pieza: '$_id', vendedor: '$vendedorId' }, pipeline: [
      { $match: { estado: { $in: ['confirmada', 'comprobante_en_revision', 'comprobante_rechazado', 'pagada'] },
        $expr: { $and: [{ $eq: ['$productoId', '$$pieza'] }, { $eq: ['$vendedorId', '$$vendedor'] }] } } }, { $limit: 1 },
    ], as: '_reservas' } },
    { $match: { '_pedidos.0': { $exists: false }, '_reservas.0': { $exists: false } } },
    { $unset: ['_pedidos', '_reservas'] }, { $sort: { createdAt: -1 } },
  ]);
};

// Vitrina pública: publicar también las piezas reservadas sin ofrecerlas a venta.
const listarVitrina = vendedorId => {
  conectado(); referencia(vendedorId);
  const pipeline = listarDisponibles(vendedorId).pipeline();
  pipeline[0] = { $match: { vendedorId: new mongoose.Types.ObjectId(String(vendedorId)), estado: { $ne: 'inactivo' } } };
  const etapas = pipeline.filter(e => !e.$unset && !(e.$match && e.$match['_pedidos.0']));
  return Producto.aggregate(etapas).then(filas => filas.map(p => {
    const disponibilidad = disponibilidadDe(p, p._pedidos?.[0], p._reservas?.[0]);
    const { _pedidos, _reservas, ...producto } = p;
    return { ...producto, disponibilidad, disponible: disponibilidad === 'disponible' };
  }));
};

module.exports = { listarVitrina, transaccion, consultar, disponibilidadDe, buscarSolicitable, filtroDisponible, listarDisponibles, tienePedido,
  reservarSolicitud, liberarSolicitud, asignarPedido, liberarPedido, mantieneReserva, confirmarVenta, editar, crearPieza, eliminar };
