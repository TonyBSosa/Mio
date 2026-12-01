const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  plataforma: { type: String, required: true, immutable: true, maxlength: 48 },
  namespace: { type: String, required: true, immutable: true, maxlength: 200 },
  externalId: { type: String, required: true, immutable: true, maxlength: 512, select: false },
  vendedorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  liveId: { type: mongoose.Schema.Types.ObjectId, ref: 'Live', immutable: true },
  usernameObserved: { type: String, maxlength: 200 },
  usernameHistory: [{ _id: false, username: String, observedAt: Date }],
  firstObservedAt: { type: Date, required: true },
  lastObservedAt: { type: Date, required: true },
  status: { type: String, enum: ['unlinked', 'linked', 'revoked'], default: 'unlinked' },
  usuarioId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  evidence: { method: String, confidence: String, reference: String, verifiedAt: Date },
  revokedAt: Date,
  revision: { type: Number, required: true, default: 0 },
}, { collection: 'emisores_externos', timestamps: true });
schema.index({ vendedorId: 1, plataforma: 1, namespace: 1, externalId: 1, liveId: 1 },
  { unique: true, name: 'sender_context_unique' });
schema.set('toJSON', { transform: (_, o) => { delete o.externalId; delete o.evidence; return o; } });
module.exports = mongoose.model('EmisorExterno', schema);
