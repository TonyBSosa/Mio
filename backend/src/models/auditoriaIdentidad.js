const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  action: { type: String, required: true, enum: ['identity_linked', 'identity_observed', 'identity_revoked', 'sender_linked', 'sender_revoked'] },
  targetId: { type: mongoose.Schema.Types.ObjectId, required: true },
  usuarioId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  vendedorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  method: { type: String, required: true, maxlength: 48 },
  evidenceReference: { type: String, maxlength: 100 },
  at: { type: Date, required: true },
}, { collection: 'auditorias_identidad', versionKey: false });
schema.index({ vendedorId: 1, targetId: 1, at: 1 });
schema.plugin(require('./plugins/appendOnlyAudit'));
module.exports = mongoose.model('AuditoriaIdentidad', schema);
