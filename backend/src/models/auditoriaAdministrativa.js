const mongoose = require("mongoose");
const schema = new mongoose.Schema(
  {
    usuarioId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      immutable: true,
    },
    actorTipo: {
      type: String,
      enum: ["admin", "sistema"],
      required: true,
      immutable: true,
    },
    accion: {
      type: String,
      enum: [
        "bloquear",
        "desbloquear",
        "suspender",
        "banear",
        "revocar-sesiones",
        "reenviar-verificacion",
        "recuperar-password",
        "suspension-vencida",
      ],
      required: true,
      immutable: true,
    },
    motivo: { type: String, required: true, maxlength: 500, immutable: true },
    fecha: { type: Date, required: true, immutable: true },
    anterior: { estado: String, hasta: Date },
    posterior: { estado: String, hasta: Date },
    resultado: {
      type: String,
      enum: [
        "aplicado",
        "pendiente",
        "aceptado",
        "simulado",
        "omitido",
        "fallido",
        "desconocido",
      ],
      required: true,
    },
    detalle: { type: String, maxlength: 80 },
    finalizadoEn: Date,
  },
  { collection: "auditorias_administrativas", versionKey: false },
);
schema.index({ usuarioId: 1, fecha: -1, _id: -1 });
schema.plugin(require('./plugins/appendOnlyAudit'), { finishPending: true });
module.exports = mongoose.model("AuditoriaAdministrativa", schema);
