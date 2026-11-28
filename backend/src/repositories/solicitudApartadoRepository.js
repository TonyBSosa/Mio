const mongoose = require('mongoose');
const Solicitud = require('../models/solicitudApartado');
const Producto = require('../models/productos');
const User = require('../models/users');
const Perfil = require('../models/perfilVendedor');
const Pedido = require('../models/pedidos');
const Comprobante = require('../models/comprobante');

// No aceptar escrituras antes de que MongoDB confirme el índice de unicidad.
// Un fallo de permisos/construcción del índice impide crear solicitudes.
let indicesListos;
const asegurarIndices = () => {
  if (!indicesListos) {
    indicesListos = Solicitud.createIndexes().catch(error => { indicesListos = undefined; throw error; });
  }
  return indicesListos;
};

module.exports = {
  asegurarIndices,
  buscarProducto: id => Producto.findById(id).lean(),
  buscarVendedor: id => User.findOne({ _id: id, rol: 'vendedor', estado: 'activo' }).lean(),
  buscarPerfil: vendedorId => Perfil.findOne({ vendedorId, activo: true }).lean(),
  buscarConfiguracion: vendedorId => Perfil.findOne({ vendedorId }).lean(),
  crear: async datos => { await asegurarIndices(); return Solicitud.create(datos); },
  listar: filtro => Solicitud.find(filtro).sort({ createdAt: -1 }).lean(),
  buscarPropia: filtro => Solicitud.findOne(filtro).lean(),
  buscarPedidosPorIds: ids => mongoose.connection.readyState === 1 && Array.isArray(ids) && ids.length
    ? Pedido.find({ _id: { $in: ids }, canceladoEn: null }).select('_id estadoEntrega planEntrega').lean()
    : [],
  rechazar: filtro => Solicitud.findOneAndDelete({ ...filtro, estado: 'pendiente' }),
  cancelarPendiente: filtro => Solicitud.findOneAndDelete({ ...filtro, estado: 'pendiente' }),
  guardarPlazo: (vendedorId, plazoReservaDias) => Perfil.findOneAndUpdate({ vendedorId }, {
    $set: { plazoReservaDias },
  }, { upsert: true, new: true, runValidators: true }),
  transaccion: operacion => mongoose.connection.transaction(operacion,
    { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } }),
  buscarEnTransaccion: (filtro, session) => Solicitud.findOne(filtro).session(session).lean(),
  tienePedido: (productoId, vendedorId, session) => Pedido.exists({ canceladoEn: null, productoId, vendedorId }).session(session),
  tieneComprobante: (reservaId, session) => Comprobante.exists({ reservaId,
    estado: { $in: ['en_revision', 'aprobado', 'rechazado'] } }).session(session),
  apartarProducto: (solicitud, session) => Producto.findOneAndUpdate({
    _id: solicitud.productoId, vendedorId: solicitud.vendedorId, estado: 'activo', reservaSolicitudId: null,
  }, { $set: { estado: 'apartado', reservaSolicitudId: solicitud._id } }, { returnDocument: 'after', session, runValidators: true }),
  liberarProducto: (solicitud, session) => Producto.findOneAndUpdate({
    _id: solicitud.productoId, vendedorId: solicitud.vendedorId, estado: 'apartado', reservaSolicitudId: solicitud._id,
  }, { $set: { estado: 'activo' }, $unset: { reservaSolicitudId: '' } }, { session, returnDocument: 'after' }),
  guardarConfirmacion: (filtro, datos, session) => Solicitud.findOneAndUpdate({ ...filtro, estado: 'pendiente' },
    { $set: datos }, { returnDocument: 'after', session, runValidators: true }),
  eliminarConfirmada: (filtro, session) => Solicitud.findOneAndDelete({ ...filtro, estado: 'confirmada',
    comprobanteRecibidoEn: null, comprobanteActualId: null, pedidoId: null }, { session }),
};
