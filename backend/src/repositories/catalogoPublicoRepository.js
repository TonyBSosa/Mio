const mongoose = require("mongoose");
const Live = require("../models/lives");
const PerfilVendedor = require("../models/perfilVendedor");
const User = require("../models/users");

const buscarVendedorPorId = async (vendedorId) => {
  if (mongoose.connection.readyState !== 1) { throw Object.assign(new Error("MongoDB no esta conectado"), { status: 503 }); }

  return require('../services/adminAccountService').expireIfNeeded(await User.findById(vendedorId));
};

const buscarPerfilPorVendedor = (vendedorId) => {
  return PerfilVendedor.findOne({
    vendedorId
  });
};

const listarProductosActivosPorVendedor = vendedorId =>
  require('../services/inventarioService').listarVitrina(vendedorId);

const listarLivesPublicosPorVendedor = (vendedorId) => {
  return Live.find({
    vendedorId,
    estado: { $in: ["programado", "activo"] }
  }).select("_id nombre descripcion fecha estado").sort({ fecha: 1, createdAt: -1 });
};

module.exports = {
  buscarVendedorPorId,
  buscarPerfilPorVendedor,
  listarProductosActivosPorVendedor,
  listarLivesPublicosPorVendedor
};
