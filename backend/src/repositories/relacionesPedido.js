const mongoose = require('mongoose');
const Pedido = require('../models/pedidos');

const conflicto = mensaje => Object.assign(new Error(mensaje), { status: 409, mensaje });
const transaccion = fn => {
  if (mongoose.connection.readyState !== 1) throw Object.assign(new Error('MongoDB no esta conectado'), { status: 503 });
  return mongoose.connection.transaction(fn, { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } });
};

// La creación/edición de pedidos debe escribir el mismo documento padre dentro
// de su transacción. Así una eliminación concurrente provoca conflicto y retry.
const bloquearReferencia = async (Modelo, id, vendedorId, session) => {
  const documento = await Modelo.findOneAndUpdate({ _id: id, vendedorId },
    { $inc: { __v: 1 } }, { new: true, session });
  if (!documento) throw conflicto('El registro relacionado ya no existe. Actualizá los datos.');
  return documento;
};

const eliminarSinPedidos = (Modelo, campo, id, vendedorId, extra = {}) => transaccion(async session => {
  const documento = await Modelo.findOneAndUpdate({ _id: id, vendedorId, ...extra },
    { $inc: { __v: 1 } }, { new: true, session });
  if (!documento) return null;
  if (await Pedido.exists({ [campo]: id, vendedorId }).session(session)) {
    throw conflicto('No se puede eliminar un registro que tiene pedidos asociados');
  }
  return Modelo.findOneAndDelete({ _id: id, vendedorId, ...extra }, { session });
});

module.exports = { transaccion, bloquearReferencia, eliminarSinPedidos };
