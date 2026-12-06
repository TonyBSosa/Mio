const mongoose = require('mongoose');
// Guardia global de contradicciones entre observaciones de distintas tiendas.
// La revocación de una observación no libera esta titularidad para otro usuario.
const schema = new mongoose.Schema({
  plataforma: { type: String, required: true, immutable: true },
  namespace: { type: String, required: true, immutable: true },
  externalId: { type: String, required: true, immutable: true, select: false },
  usuarioId: { type: mongoose.Schema.Types.ObjectId, required: true, immutable: true },
}, { collection: 'titulares_emisor', timestamps: true });
schema.index({ plataforma: 1, namespace: 1, externalId: 1 }, { unique: true, name: 'sender_owner_unique' });
module.exports = mongoose.model('TitularEmisor', schema);
