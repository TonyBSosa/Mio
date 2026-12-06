const mongoose = require("mongoose");
const schema = new mongoose.Schema(
  {
    compradorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },
    vendedorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },
    productoId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Producto",
      required: true,
      immutable: true,
    },
  },
  { timestamps: true, collection: "deseos" },
);
schema.index({ compradorId: 1, productoId: 1 }, { unique: true });
schema.index({ vendedorId: 1, productoId: 1 });
module.exports = mongoose.model("Deseo", schema);
