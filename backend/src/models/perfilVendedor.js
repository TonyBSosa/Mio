const mongoose = require("mongoose");

const perfilVendedorSchema = new mongoose.Schema(
  {
    mostrarPrecios: { type: Boolean, default: true },
    mostrarWhatsApp: { type: Boolean, default: true },
    plazoReservaDias: { type: Number, enum: [3, 7], default: 3 },
    aceptacionLive: { type: String, enum: ['manual', 'automatica'], default: 'manual' },
    reclamacionHoras: { type: Number, enum: [12, 24, 48], default: 24 },
    codigoSoloLive: { type: Boolean, default: false },
    catalogoScopeLive: { type: String, enum: ['todos', 'categorias', 'manual'], default: 'todos' },
    categoriasLive: { type: [String], default: [] },
    vendedorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true
    },

    nombrePublico: {
      type: String,
      trim: true
    },

    descripcion: {
      type: String,
      trim: true
    },

    facebook: {
      type: String,
      trim: true
    },

    instagram: {
      type: String,
      trim: true
    },

    tiktok: {
      type: String,
      trim: true
    },

    whatsapp: {
      type: String,
      trim: true
    },

    enlaceLive: {
      type: String,
      trim: true
    },

    modalidadesEntrega: {
      local: {
        activo: { type: Boolean, default: false },
        direccion: { type: String, trim: true, maxlength: 200, default: "" },
        googleMapsUrl: { type: String, trim: true, maxlength: 500, default: "" },
        fotoUrl: { type: String, trim: true, maxlength: 500, default: "" },
        horario: { type: String, trim: true, maxlength: 120, default: "" },
        referencia: { type: String, trim: true, maxlength: 250, default: "" }
      },
      encomienda: {
        activo: { type: Boolean, default: false },
        empresas: { type: String, trim: true, maxlength: 200, default: "" },
        costoReferencia: { type: Number, min: 0, default: 0 },
        notas: { type: String, trim: true, maxlength: 250, default: "" }
      },
      puntoComun: {
        activo: { type: Boolean, default: false },
        zonasFrecuentes: { type: String, trim: true, maxlength: 200, default: "" },
        notas: { type: String, trim: true, maxlength: 250, default: "" }
      }
    },

    activo: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true,
    collection: "perfiles_vendedores"
  }
);

const PerfilVendedor = mongoose.model("PerfilVendedor", perfilVendedorSchema);

module.exports = PerfilVendedor;
