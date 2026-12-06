const mongoose = require("mongoose");
const Pedido = require("../models/pedidos");
const Producto = require("../models/productos");

const inventario = require('../services/inventarioService');
const crearProducto = data => inventario.crearPieza(data);
const buscarRegistro = (vendedorId, registroOperacion) => Producto.findOne({ vendedorId, registroOperacion }).select('+registroHuella');

const listarPorVendedor = (vendedorId) => {
  return Producto.find({
    vendedorId
  }).sort({ createdAt: -1 });
};

// Reutiliza la disponibilidad comercial (incluye pedidos y reservas heredadas).
const buscarDisponibles = (vendedorId, { patron, exacto, pagina, categoriaPatron }) => {
  const consulta = inventario.listarDisponibles(vendedorId);
  // Ordenar antes de los lookups permite parar al completar la página.
  consulta.pipeline().pop(); // orden reciente del listado general
  consulta.pipeline().splice(1, 0, { $match: {
    ...(categoriaPatron ? { categoria: { $regex: categoriaPatron, $options: 'i' } } : {}), $or: [
    { codigo: { $regex: patron, $options: 'i' } },
    { nombre: { $regex: patron, $options: 'i' } },
  ] } });
  consulta.pipeline().splice(2, 0,
    { $set: { _exacto: { $cond: [{ $regexMatch: { input: { $ifNull: ['$codigo', ''] }, regex: exacto, options: 'i' } }, 1, 0] } } },
    { $sort: { _exacto: -1, createdAt: -1, _id: 1 } },
  );
  return consulta.append(
    { $skip: (pagina - 1) * 5 },
    { $limit: 6 },
    { $project: { nombre: 1, codigo: 1, precio: 1, foto: 1, estado: 1, categoria: 1,
      disponibilidad: { $literal: 'disponible' }, unidadesDisponibles: { $literal: 1 } } },
  ).option({ maxTimeMS: 5000 });
};

const listarCategoriasDisponibles = vendedorId => inventario.listarDisponibles(vendedorId).append(
  { $match: { categoria: { $type: 'string', $ne: '' } } },
  { $group: { _id: '$categoria' } },
  { $sort: { _id: 1 } },
  { $project: { _id: 0, categoria: '$_id' } },
).option({ maxTimeMS: 5000 });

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
  listarCategoriasDisponibles,
  buscarRegistro,
  buscarDisponibles,
  crearProducto,
  listarPorVendedor,
  buscarPorIdYVendedor,
  actualizarPorIdYVendedor,
  eliminarPorIdYVendedor,
  tienePedidosAsociados
};
