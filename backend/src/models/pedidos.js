const mongoose = require("mongoose");

const pedidoSchema = new mongoose.Schema(
  {
    confirmacionCompraId: { type: mongoose.Schema.Types.ObjectId, ref: 'ConfirmacionCompra', immutable: true },
    inventarioLiberadoEn: Date,
    canceladoEn: { type: Date, default: null },
    reservaSolicitudId: { type: mongoose.Schema.Types.ObjectId, ref: 'SolicitudApartado', immutable: true },
    comprobanteId: { type: mongoose.Schema.Types.ObjectId, ref: 'Comprobante', immutable: true },
    clienteId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Cliente",
      required: true
    },

    liveId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Live"
    },

    productoId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Producto"
    },

    vendedorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    producto: {
      type: String,
      required: true,
      trim: true
    },

    cantidad: {
      type: Number,
      default: 1,
      min: 1
    },

    precio: {
      type: Number,
      required: true,
      min: 0
    },

    estadoPago: {
      type: String,
      enum: ["pendiente", "pagado"],
      default: "pendiente"
    },

    estadoEntrega: {
      type: String,
      enum: ["pendiente", "entregado"],
      default: "pendiente"
    },

    planEntrega: {
      type: new mongoose.Schema({
        tipo: { type: String, enum: ['local', 'zona_comun', 'punto_comun', 'encomienda'], required: true },
        soloModalidad: { type: Boolean, default: undefined },
        lugar: { type: String, trim: true, maxlength: 200, default: undefined },
        fecha: { type: String, default: undefined },
        googleMapsUrl: { type: String, trim: true, maxlength: 500, default: undefined },
        fotoLocalUrl: { type: String, trim: true, maxlength: 500, default: undefined },
        horario: { type: String, trim: true, maxlength: 120, default: undefined },
        instrucciones: { type: String, trim: true, maxlength: 300, default: undefined },
        empresaEnvio: { type: String, trim: true, maxlength: 120, default: undefined },
        costoEnvio: { type: Number, min: 0, default: undefined },
        estadoCobroEnvio: { type: String, enum: ['por_cobrar', 'pagado'], default: undefined },
        numeroGuia: { type: String, trim: true, maxlength: 100, default: undefined },
        notificadoEn: { type: String, trim: true, maxlength: 60, default: undefined }
      }, { _id: false }),
      default: undefined
    },

    observaciones: {
      type: String,
      trim: true
    }
  },
  {
    timestamps: true,
    collection: "pedidos"
  }
);

pedidoSchema.index({ reservaSolicitudId: 1 }, { unique: true, partialFilterExpression: { reservaSolicitudId: { $type: 'objectId' } } });
// Consultas de disponibilidad: vendedor + pieza + pedido no cancelado.
pedidoSchema.index({ vendedorId: 1, productoId: 1, canceladoEn: 1 });
const Pedido = mongoose.model("Pedido", pedidoSchema);

module.exports = Pedido;
