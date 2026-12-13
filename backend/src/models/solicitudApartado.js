const mongoose = require('mongoose');

const solicitudSchema = new mongoose.Schema({
  commercialVersion: { type: String, enum: ['local-v1', 'live-beta-v1'], immutable: true },
  compradorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: function () { return !this.emisorId; }, immutable: true },
  emisorId: { type: mongoose.Schema.Types.ObjectId, ref: 'EmisorExterno', immutable: true },
  emisorSubjectKey: { type: String, immutable: true, select: false },
  origenEventKey: { type: String, immutable: true, select: false },
  usernameObservado: { type: String, maxlength: 200, immutable: true },
  liveId: { type: mongoose.Schema.Types.ObjectId, ref: 'Live', immutable: true },
  canalOrigen: { type: String, enum: ['manual', 'vitrina', 'live'], immutable: true },
  compradorConfirmadoEn: Date,
  confirmacionCompraId: { type: mongoose.Schema.Types.ObjectId, ref: 'ConfirmacionCompra' },
  canceladoEn: Date,
  productoId: { type: mongoose.Schema.Types.ObjectId, ref: 'Producto', required: true, immutable: true },
  vendedorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  compradorTelefono: { type: String, maxlength: 16, immutable: true, select: false },
  telefonoCompartidoEn: { type: Date, immutable: true },
  compradorNombre: { type: String, required: true, immutable: true },
  productoNombre: { type: String, required: true, immutable: true },
  productoCodigo: { type: String, default: '', immutable: true },
  tiendaNombre: { type: String, required: true, immutable: true },
  precioRegistrado: { type: Number, min: 0, immutable: true },
  precioConfirmado: { type: Number, min: 0 },
  estado: { type: String, enum: ['pendiente', 'confirmada', 'rechazada', 'expirada', 'cancelada', 'comprobante_en_revision', 'comprobante_rechazado', 'pagada'], default: 'pendiente', required: true },
  confirmadoEn: Date,
  aceptacionModo: { type: String, enum: ['manual', 'automatica'] },
  reclamacionHoras: { type: Number, enum: [12, 24, 48] },
  reclamableHasta: Date,
  comentarioId: { type: String, maxlength: 512, immutable: true, select: false },
  comentadoEn: Date,
  rechazadoEn: Date,
  venceEn: Date,
  expiradoEn: Date,
  inventarioLiberado: Boolean,
  motivoLiberacion: String,
  comprobanteRecibidoEn: Date,
  comprobanteActualId: { type: mongoose.Schema.Types.ObjectId, ref: 'Comprobante' },
  corregirHasta: Date,
  pagadoEn: Date,
  pedidoId: { type: mongoose.Schema.Types.ObjectId, ref: 'Pedido' },
  plazoReservaDias: { type: Number, enum: [3, 7] },
  esPrueba: { type: Boolean, default: false },
}, { timestamps: true, collection: 'solicitudes_apartado' });

solicitudSchema.index({ compradorId: 1, productoId: 1 }, {
  unique: true, partialFilterExpression: { compradorId: { $type: 'objectId' }, estado: 'pendiente' }, name: 'solicitud_pendiente_unica_v73',
});
solicitudSchema.index({ compradorId: 1, createdAt: -1 });
solicitudSchema.index({ compradorId: 1, productoId: 1 }, {
  unique: true, partialFilterExpression: { compradorId: { $type: 'objectId' }, estado: { $in: ['pendiente', 'confirmada'] } }, name: 'solicitud_activa_unica_v73',
});
solicitudSchema.index({ vendedorId: 1, createdAt: -1 });
solicitudSchema.index({ compradorId: 1, productoId: 1 }, {
  unique: true, partialFilterExpression: { compradorId: { $type: 'objectId' }, estado: { $in: ['pendiente', 'confirmada', 'comprobante_en_revision'] } }, name: 'solicitud_ciclo_activo_unica_v73',
});
solicitudSchema.index({ estado: 1, esPrueba: 1, venceEn: 1 }); // Sin TTL: conservar historial.
solicitudSchema.index({ compradorId: 1, productoId: 1 }, {
  unique: true, partialFilterExpression: { compradorId: { $type: 'objectId' }, estado: { $in: ['pendiente', 'confirmada', 'comprobante_en_revision', 'comprobante_rechazado', 'pagada'] } }, name: 'solicitud_financiera_unica_v73',
});
solicitudSchema.index({ estado: 1, esPrueba: 1, corregirHasta: 1 });
solicitudSchema.index({ vendedorId: 1, origenEventKey: 1 }, { unique: true, name: 'origen_evento_unico_v73',
  partialFilterExpression: { origenEventKey: { $type: 'string' } } });
solicitudSchema.index({ vendedorId: 1, emisorSubjectKey: 1, productoId: 1 }, { unique: true, name: 'emisor_producto_activo_v73',
  partialFilterExpression: { emisorSubjectKey: { $type: 'string' }, estado: { $in: ['pendiente', 'confirmada', 'comprobante_en_revision', 'comprobante_rechazado', 'pagada'] } } });
solicitudSchema.path('emisorId').validate(function (v) { return !(v && this.compradorId); }, 'Un solo tipo de titular por solicitud');
solicitudSchema.set('toJSON', { transform: (_, o) => { delete o.emisorSubjectKey; delete o.origenEventKey; delete o.emisorId; return o; } });

module.exports = mongoose.model('SolicitudApartado', solicitudSchema);
