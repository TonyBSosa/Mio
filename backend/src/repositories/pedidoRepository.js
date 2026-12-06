const mongoose = require("mongoose");
const Cliente = require("../models/clientes");
const Live = require("../models/lives");
const Pedido = require("../models/pedidos");
const Producto = require("../models/productos");

const relaciones = require('./relacionesPedido');
const inventario = require('../services/inventarioService');
const bloquearRelaciones = async (data, vendedorId, session) => {
  if (data.clienteId) await relaciones.bloquearReferencia(Cliente, data.clienteId, vendedorId, session);
  if (data.liveId) await relaciones.bloquearReferencia(Live, data.liveId, vendedorId, session);
};
const crearPedido = async (data, session) => {
  if (data.productoId && !session) return transaccion(tx => crearPedido(data, tx));
  if (session) await bloquearRelaciones(data, data.vendedorId, session);
  if (data.productoId) {
    data = { ...data, _id: data._id || new mongoose.Types.ObjectId() };
    if (Number(data.cantidad ?? 1) !== 1 || !await inventario.asignarPedido(data.productoId, data.vendedorId, session, data._id))
      throw Object.assign(new Error('La pieza no esta disponible'), { status: 409 });
  }
  return session ? (await Pedido.create([data], { session }))[0] : Pedido.create(data);
};

const listarPorVendedor = (vendedorId) => {
  return Pedido.find({
    vendedorId, canceladoEn: null
  }).sort({ createdAt: -1 });
};

const buscarPorIdYVendedor = (id, vendedorId) => {
  return Pedido.findOne({
    _id: id,
    vendedorId, canceladoEn: null
  });
};

const actualizarPorIdYVendedor = async (id, vendedorId, data, session) => {
  if (!session && (data.clienteId !== undefined || data.liveId !== undefined)) {
    return relaciones.transaccion(sesion => actualizarPorIdYVendedor(id, vendedorId, data, sesion));
  }
  if (session) await bloquearRelaciones(data, vendedorId, session);
  const tocaFinanzas = ['clienteId', 'liveId', 'producto', 'cantidad', 'precio', 'estadoPago'].some(campo => data[campo] !== undefined);
  return Pedido.findOneAndUpdate(
    {
      _id: id,
      vendedorId, canceladoEn: null,
      ...(data.planEntrega !== undefined ? { estadoEntrega: 'pendiente' } : {}),
      ...(tocaFinanzas ? { reservaSolicitudId: null } : {})
    },
    data,
    { new: true, runValidators: true, session }
  );
};

const eliminarPorIdYVendedor = (id, vendedorId, session) => Pedido.findOneAndUpdate({ _id: id, vendedorId, reservaSolicitudId: null, canceladoEn: null }, { $set: { canceladoEn: new Date() } }, { new: true, session });
const transaccion = operacion => {
 if (mongoose.connection.readyState !== 1) throw Object.assign(new Error('MongoDB no esta conectado'), { status: 503 });
 return mongoose.connection.transaction(operacion, { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } });
};

const buscarClientePorIdYVendedor = (clienteId, vendedorId, session) => {
  return Cliente.findOne({
    _id: clienteId,
    vendedorId
  }).session(session || null);
};

const buscarLivePorIdYVendedor = (liveId, vendedorId, session) => {
  return Live.findOne({
    _id: liveId,
    vendedorId
  }).session(session || null);
};

const buscarProductoPorIdYVendedor = (productoId, vendedorId, session) => {
  return Producto.findOne({
    _id: productoId,
    vendedorId
  }).session(session || null);
};

// Adaptadores de compatibilidad: la autoridad de inventario es única.
const apartarProductoPorIdYVendedor = (productoId, vendedorId, session, pedidoId) =>
  inventario.asignarPedido(productoId, vendedorId, session, pedidoId);
const liberarProductoPorIdYVendedor = (productoId, vendedorId, session, pedidoId) =>
  inventario.liberarPedido(productoId, vendedorId, session, pedidoId);

module.exports = {
  transaccion,
  buscarProductoPorIdYVendedor,
  apartarProductoPorIdYVendedor,
  liberarProductoPorIdYVendedor,
  crearPedido,
  listarPorVendedor,
  buscarPorIdYVendedor,
  actualizarPorIdYVendedor,
  eliminarPorIdYVendedor,
  buscarClientePorIdYVendedor,
  buscarLivePorIdYVendedor
};
