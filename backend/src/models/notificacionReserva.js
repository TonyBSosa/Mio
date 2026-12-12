const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  reservaId: { type: mongoose.Schema.Types.ObjectId, required: true, immutable: true },
  compradorId: { type: mongoose.Schema.Types.ObjectId, required: true, immutable: true },
  vendedorId: { type: mongoose.Schema.Types.ObjectId, required: true, immutable: true },
  destinatarioHash: { type: String, required: true, select: false, immutable: true },
  verificadoEn: { type: Date, required: true, immutable: true },
  estado: { type: String, enum: ['pendiente','preparando','enviando','aceptado','simulado','fallido','desconocido','omitido'], default: 'pendiente' },
  intentos: { type: Number, default: 0, min: 0, max: 3 },
  proximoIntento: { type: Date, required: true },
  bloqueoHasta: Date,
  claim: { type: String, select: false },
  correlacion: String,
}, { timestamps: true, collection: 'notificaciones_reserva' });
schema.index({ reservaId: 1 }, { unique: true });
schema.index({ estado: 1, proximoIntento: 1 });
schema.index({ estado: 1, bloqueoHasta: 1 });
module.exports = mongoose.model('NotificacionReserva', schema);
