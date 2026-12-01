const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  externalIdentityId: { type: mongoose.Schema.Types.ObjectId, ref: 'IdentidadExterna' },
  identityRevision: Number,
  credentialVersion: { type: String },
  usuarioId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  expiresAt: { type: Date, required: true, expires: 0 }
}, { collection: 'sesiones' });
module.exports = mongoose.model('Sesion', schema);
