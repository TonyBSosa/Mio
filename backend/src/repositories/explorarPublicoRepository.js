const mongoose = require("mongoose");
const Live = require("../models/lives");
const PerfilVendedor = require("../models/perfilVendedor");
const User = require("../models/users");

const camposPerfil = 'vendedorId nombrePublico descripcion facebook instagram tiktok whatsapp mostrarWhatsApp enlaceLive';
const camposEvento = '_id vendedorId nombre descripcion fecha estado';

const escaparRegex = (texto) => {
  return String(texto).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

const listarVendedoresUsuariosActivos = async () => {
  if (mongoose.connection.readyState !== 1) { throw Object.assign(new Error("MongoDB no esta conectado"), { status: 503 }); }

  return User.find({
    ...require('../services/accountRoles').roleFilter('vendedor'),
    estado: "activo", deletedAt: null,
    $or: [{ emailVerificationRequired: { $ne: true } }, { emailVerifiedAt: { $type: 'date' } }]
  }).select("_id");
};

const listarPerfilesActivos = () => {
  return PerfilVendedor.find({
    activo: true
  }).select(camposPerfil);
};

const listarEventosPublicos = () => {
  return Live.find({
    estado: { $in: ["activo", "programado"] }
  }).select(camposEvento).sort({ fecha: 1, createdAt: -1 });
};

const buscarPerfiles = (texto) => {
  const patron = escaparRegex(texto.trim());

  return PerfilVendedor.find({
    activo: true,
    $or: [
      { nombrePublico: { $regex: patron, $options: "i" } },
      { descripcion: { $regex: patron, $options: "i" } }
    ]
  }).select(camposPerfil);
};

const buscarEventos = (texto) => {
  const patron = escaparRegex(texto.trim());

  return Live.find({
    estado: { $in: ["activo", "programado"] },
    $or: [
      { nombre: { $regex: patron, $options: "i" } },
      { descripcion: { $regex: patron, $options: "i" } }
    ]
  }).select(camposEvento).sort({ fecha: 1, createdAt: -1 });
};

module.exports = {
  escaparRegex,
  listarVendedoresUsuariosActivos,
  listarPerfilesActivos,
  listarEventosPublicos,
  buscarPerfiles,
  buscarEventos
};
