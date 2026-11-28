const mongoose = require("mongoose");
const Live = require("../models/lives");
const Pedido = require("../models/pedidos");

let baseIndice, indiceListo;
const asegurarIndiceActivo = async () => {
  if (mongoose.connection.readyState !== 1) throw Object.assign(new Error('MongoDB no esta conectado'), { status: 503 });
  if (!indiceListo || baseIndice !== mongoose.connection.db) {
    baseIndice = mongoose.connection.db;
    indiceListo = Live.collection.createIndex({ vendedorId: 1 }, {
      unique: true, partialFilterExpression: { estado: 'activo' }, name: 'live_activo_unico_por_vendedor'
    }).catch(() => {
      indiceListo = null;
      const mensaje = 'No se pudo asegurar un único Live activo. Se requiere revisar los datos e índices.';
      throw Object.assign(new Error(mensaje), { status: 503, mensaje });
    });
  }
  await indiceListo;
};
const escribir = async (data, operacion) => {
  if (data.estado === 'activo') await asegurarIndiceActivo();
  try { return await operacion(); }
  catch (error) {
    if (error.code === 11000) {
      const mensaje = 'Ya existe un Live activo. Finalice o pause el Live actual antes de activar otro.';
      throw Object.assign(new Error(mensaje), { status: 409, mensaje });
    }
    throw error;
  }
};
const crearLive = data => escribir(data, () => Live.create(data));

const listarPorVendedor = (vendedorId) => {
  return Live.find({
    vendedorId
  }).sort({ createdAt: -1 });
};

const buscarPorIdYVendedor = (id, vendedorId) => {
  return Live.findOne({
    _id: id,
    vendedorId
  });
};

const buscarActivoPorVendedor = (vendedorId) => {
  return Live.findOne({
    vendedorId,
    estado: "activo"
  }).sort({ updatedAt: -1 });
};

const buscarOtroActivoPorVendedor = (id, vendedorId) => {
  return Live.findOne({
    _id: { $ne: id },
    vendedorId,
    estado: "activo"
  });
};

const actualizarPorIdYVendedor = (id, vendedorId, data, estadoEsperado) => escribir(data, async () => {
  const resultado = await Live.findOneAndUpdate(
    {
      _id: id,
      vendedorId,
      ...(estadoEsperado !== undefined ? { estado: estadoEsperado } : {})
    },
    data,
    { new: true, runValidators: true }
  );
  if (!resultado && estadoEsperado !== undefined) {
    const mensaje = 'El Live cambió durante la operación. Actualizá antes de reintentar.';
    throw Object.assign(new Error(mensaje), { status: 409, mensaje });
  }
  return resultado;
});

const eliminarPorIdYVendedor = (id, vendedorId) =>
  require('./relacionesPedido').eliminarSinPedidos(Live, 'liveId', id, vendedorId, { estado: { $ne: 'activo' } });

const tienePedidosAsociados = async (liveId, vendedorId) => {
  if (mongoose.connection.readyState !== 1) { throw Object.assign(new Error("MongoDB no esta conectado"), { status: 503 }); }

  const pedido = await Pedido.exists({
    liveId,
    vendedorId
  });

  return Boolean(pedido);
};

module.exports = {
  crearLive,
  listarPorVendedor,
  buscarPorIdYVendedor,
  buscarActivoPorVendedor,
  buscarOtroActivoPorVendedor,
  actualizarPorIdYVendedor,
  eliminarPorIdYVendedor,
  tienePedidosAsociados
};
