const mongoose = require('mongoose');
const inventario = require('../services/inventarioService');
const Solicitud = require('../models/solicitudApartado');
const Producto = require('../models/productos');
const Pedido = require('../models/pedidos');

module.exports = {
  transaccion: operacion => mongoose.connection.transaction(operacion,
    { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } }),
  buscar: (filtro, session) => Solicitud.findOne(filtro).session(session).lean(),
  buscarProducto: (solicitud, session) => Producto.findOne({ _id: solicitud.productoId,
    vendedorId: solicitud.vendedorId }).session(session).lean(),
  tienePedido: (solicitud, session) => Pedido.exists({ canceladoEn: null,
    productoId: solicitud.productoId, vendedorId: solicitud.vendedorId }).session(session),
  liberarProducto: (solicitud, session, corte) => inventario.liberarSolicitud(solicitud, session, 'vencimiento', corte),
  guardar: (filtro, datos, session) => Solicitud.findOneAndUpdate(filtro, { $set: datos },
    { session, returnDocument: 'after', runValidators: true }),
  listarCandidatas: filtro => Solicitud.find(filtro).select('_id').sort({ venceEn: 1, _id: 1 }).limit(100).lean(),
  existen: filtro => Solicitud.exists(filtro),
};
