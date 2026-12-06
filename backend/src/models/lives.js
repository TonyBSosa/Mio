const mongoose = require("mongoose");

const liveSchema = new mongoose.Schema(
  {
    cabina: {
      providerMode: {type:String,enum:['simulated','controlled','tiktok'],default:'simulated'},
      roomId: {type:String,maxlength:40},
      handle: { type: String, default: 'demo.local', maxlength: 80 },
      catalogo: { type: String, enum: ['completo', 'progresivo', 'oculto'], default: 'completo' },
      canales: { type: String, enum: ['chat', 'chat_vitrina'], default: 'chat_vitrina' },
      mostrarAgotados: { type: Boolean, default: false },
      codigoSolo: { type: Boolean, default: false },
      usarDestacado: { type: Boolean, default: false },
      captura: { type: Boolean, default: true },
      productosIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Producto' }],
      publicadosIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Producto' }],
      destacadoId: { type: mongoose.Schema.Types.ObjectId, ref: 'Producto' },
      revision: { type: Number, default: 0 },
    },
    nombre: {
      type: String,
      required: true,
      trim: true
    },

    descripcion: {
      type: String,
      trim: true
    },

    fecha: {
      type: Date
    },

    estado: {
      type: String,
      enum: ["programado", "activo", "pausado", "finalizado", "cancelado"],
      default: "programado"
    },

    vendedorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    }
  },
  {
    timestamps: true,
    collection: "lives"
  }
);

liveSchema.index({ vendedorId: 1 }, {
  unique: true, partialFilterExpression: { estado: 'activo' }, name: 'live_activo_unico_por_vendedor'
});
const Live = mongoose.model("Live", liveSchema);

module.exports = Live;
