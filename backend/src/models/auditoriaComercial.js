const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  tipo: { type: String, required: true, enum: ['solicitud_origen', 'reserva_aceptada', 'solicitud_rechazada', 'confirmacion_comprador', 'cancelacion_comprador', 'cobro_tradicional', 'cancelacion_vendedor'] },
  actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  vendedorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  entidadId: { type: mongoose.Schema.Types.ObjectId, required: true },
  reservaIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'SolicitudApartado' }],
  fecha: { type: Date, required: true },
}, { collection: 'auditorias_comerciales', versionKey: false });
schema.index({ vendedorId: 1, fecha: -1 });
schema.plugin(require('./plugins/appendOnlyAudit'));
module.exports = mongoose.model('AuditoriaComercial', schema);
