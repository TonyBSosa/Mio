const mongoose = require("mongoose");
const Pedido = require("../models/pedidos");
const Producto = require("../models/productos");

const inventario = require('../services/inventarioService');
const crearProducto = data => inventario.crearPieza(data);

const listarPorVendedor = (vendedorId) => {
  return Producto.find({
    vendedorId
  }).sort({ createdAt: -1 });
};

const buscarPorIdYVendedor = (id, vendedorId) => {
  return Producto.findOne({
    _id: id,
    vendedorId
  });
};

const actualizarPorIdYVendedor = (id, vendedorId, data) => inventario.editar(id, vendedorId, data);
const eliminarPorIdYVendedor = (id, vendedorId) => inventario.eliminar(id, vendedorId);

const tienePedidosAsociados = async (productoId, vendedorId) => {
  if (mongoose.connection.readyState !== 1) { throw Object.assign(new Error("MongoDB no esta conectado"), { status: 503 }); }

  const pedido = await Pedido.exists({
    productoId,
    vendedorId
  });

  return Boolean(pedido);
};

module.exports = {
  crearProducto,
  listarPorVendedor,
  buscarPorIdYVendedor,
  actualizarPorIdYVendedor,
  eliminarPorIdYVendedor,
  tienePedidosAsociados
};
