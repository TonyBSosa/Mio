const mongoose = require("mongoose");

const productoSchema = new mongoose.Schema(
  {
    registroOperacion: { type: String, select: false },
    registroHuella: { type: String, select: false },
    asignacionPedidoId: { type: mongoose.Schema.Types.ObjectId, ref: 'Pedido' },
    reservaSolicitudId: { type: mongoose.Schema.Types.ObjectId, ref: 'SolicitudApartado' },
    vendedorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    codigo: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: 30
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

    categoria: {
      type: String,
      trim: true
    },

    foto: {
      type: String,
      trim: true
    },

    precio: {
      type: Number,
      required: true,
      min: 0
    },

    estado: {
      type: String,
      enum: ["activo", "inactivo", "apartado"],
      default: "activo"
    }
  },
  {
    timestamps: true,
    collection: "productos"
  }
);

productoSchema.index({ vendedorId: 1, registroOperacion: 1 }, {
  unique: true, partialFilterExpression: { registroOperacion: { $type: 'string' } },
});
productoSchema.set('toJSON', { transform: (_doc, objeto) => {
  delete objeto.registroOperacion;
  delete objeto.registroHuella;
  return objeto;
} });

productoSchema.index(
  { vendedorId: 1, codigo: 1 },
  { unique: true, partialFilterExpression: { codigo: { $type: "string" } } }
);

const Producto = mongoose.model("Producto", productoSchema);

module.exports = Producto;
