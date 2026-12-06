const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  usuarioId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  proveedor: { type: String, required: true, immutable: true, maxlength: 48 },
  namespace: { type: String, required: true, immutable: true, maxlength: 200 },
  openId: { type: String, required: true, immutable: true, maxlength: 512, select: false },
  unionNamespace: { type: String, maxlength: 200 },
  unionId: { type: String, maxlength: 512, select: false },
  username: { type: String, maxlength: 200 },
  usernameHistory: [{ _id: false, username: String, observedAt: Date }],
  linkedAt: { type: Date, required: true },
  verifiedAt: { type: Date, required: true },
  verificationMethod: { type: String, required: true, enum: ['provider_verified'] },
  linkGuard: { type: Number, default: 0, select: false },
  revision: { type: Number, default: 0, required: true },
  status: { type: String, enum: ['verified', 'revoked'], required: true },
  revokedAt: Date,
}, { collection: 'identidades_externas', timestamps: true });
// Una revocación conserva la titularidad: no libera un identificador para otro comprador.
schema.index({ proveedor: 1, namespace: 1, openId: 1 }, { unique: true, name: 'external_subject_unique' });
schema.index({ proveedor: 1, unionNamespace: 1, unionId: 1 }, { unique: true,
  name: 'external_union_unique', partialFilterExpression: { unionNamespace: { $type: 'string' }, unionId: { $type: 'string' } } });
schema.index({ usuarioId: 1 });
schema.set('toJSON', { transform: (_, o) => { delete o.linkGuard; delete o.openId; delete o.unionId; delete o.usernameHistory; return o; } });
module.exports = mongoose.model('IdentidadExterna', schema);
