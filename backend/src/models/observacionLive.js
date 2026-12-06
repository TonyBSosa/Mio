const mongoose = require('mongoose');
// Evidencia del detector/revisión. Nunca es una reserva ni otra autoridad de stock.
const schema = new mongoose.Schema({
  vendedorId: { type: mongoose.Schema.Types.ObjectId, required: true },
  liveId: { type: mongoose.Schema.Types.ObjectId, required: true },
  eventKey: { type: String, required: true, select: false },
  emisorId: { type: mongoose.Schema.Types.ObjectId, required: true, select: false },
  username: String, content: { type: String, maxlength: 500 }, tipo: String, motivo: String,
  productoContextoId: mongoose.Schema.Types.ObjectId,
  productoId: mongoose.Schema.Types.ObjectId,
  solicitudId: mongoose.Schema.Types.ObjectId,
  revisada: { type: Boolean, default: false },
  source: { type: String, enum: ['SIMULATED','TIKTOK_CONTROLLED','TIKTOK_LIVE'], default: 'SIMULATED' },
}, { timestamps: true, collection: 'observaciones_live' });
schema.index({ vendedorId: 1, liveId: 1, eventKey: 1 }, { unique: true });
schema.index({ vendedorId: 1, liveId: 1, createdAt: -1 });
module.exports = mongoose.model('ObservacionLive', schema);
