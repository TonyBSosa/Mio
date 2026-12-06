const mongoose = require('mongoose');
// Sobre de confirmación del comprador, NO otro pedido, venta o saldo de stock.
const schema = new mongoose.Schema({
  compradorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  vendedorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  conjuntoKey: { type: String, required: true, immutable: true, select: false },
  lineas: [{ _id: false, reservaId: { type: mongoose.Schema.Types.ObjectId, ref: 'SolicitudApartado', required: true },
    cantidad: { type: Number, enum: [1], required: true }, precioCentavos: { type: Number, min: 0, required: true } }],
  totalCentavos: { type: Number, required: true, min: 0 },
  confirmadoEn: { type: Date, required: true },
}, { collection: 'confirmaciones_compra', versionKey: false });
schema.index({ compradorId: 1, vendedorId: 1, conjuntoKey: 1 }, { unique: true, name: 'confirmacion_conjunto_unico' });
module.exports = mongoose.model('ConfirmacionCompra', schema);
