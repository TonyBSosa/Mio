const mongoose = require('mongoose');
const inventario = require('../services/inventarioService');
const Solicitud = require('../models/solicitudApartado');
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
  return indicesListos.then(() => require('../services/notificacionReservaService').asegurarIndices());
};

module.exports = {
  asegurarIndices,
  buscarProducto: id => inventario.buscarSolicitable(id),
  buscarVendedor: async id => {
    const u = await require('../services/adminAccountService').expireIfNeeded(await User.findById(id));
    return require('../services/credentialService').vigente(u) && require('../services/accountRoles').hasRole(u, 'vendedor') ? u.toObject() : null;
  },
  buscarPerfil: vendedorId => Perfil.findOne({ vendedorId, activo: true }).lean(),
  buscarConfiguracion: vendedorId => Perfil.findOne({ vendedorId }).lean(),
  crear: async (datos, session) => {
    if (!session) { await asegurarIndices(); return Solicitud.create(datos); }
    return (await Solicitud.create([datos], { session }))[0];
  },
  listar: filtro => Solicitud.find(filtro).select('+compradorTelefono').sort({ createdAt: -1 }).lean(),
  buscarPropia: filtro => Solicitud.findOne(filtro).select('+compradorTelefono').lean(),
  buscarPedidosPorIds: ids => mongoose.connection.readyState === 1 && Array.isArray(ids) && ids.length
    ? Pedido.find({ _id: { $in: ids }, canceladoEn: null }).select('_id estadoEntrega planEntrega').lean()
    : [],
  rechazar: filtro => Solicitud.findOneAndDelete({ ...filtro, estado: 'pendiente' }),
  rechazarConHistorial: async filtro => mongoose.connection.transaction(async session => {
    const result = await Solicitud.findOneAndUpdate({ ...filtro, estado: 'pendiente' },
      { $set: { estado: 'rechazada', rechazadoEn: new Date() } }, { session, returnDocument: 'after' });
    if (result) await require('../models/auditoriaComercial').create([{ tipo: 'solicitud_rechazada',
      actorId: result.vendedorId, vendedorId: result.vendedorId, entidadId: result._id,
      reservaIds: [result._id], fecha: new Date() }], { session });
    return result;
  }),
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
  apartarProducto: (solicitud, session) => inventario.reservarSolicitud(solicitud, session),
  liberarProducto: (solicitud, session) => inventario.liberarSolicitud(solicitud, session),
  guardarConfirmacion: (filtro, datos, session) => Solicitud.findOneAndUpdate({ ...filtro, estado: 'pendiente' },
    { $set: datos }, { returnDocument: 'after', session, runValidators: true }),
  eliminarConfirmada: (filtro, session) => Solicitud.findOneAndDelete({ ...filtro, estado: 'confirmada',
    comprobanteRecibidoEn: null, comprobanteActualId: null, pedidoId: null }, { session }),
};
