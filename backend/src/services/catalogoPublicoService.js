const mongoose = require("mongoose");

const catalogoPublicoRepository = require("../repositories/catalogoPublicoRepository");
const expiracion = require('./expiracionReservasService');

const crearError = (status, mensaje) => {
  const error = new Error(mensaje);
  error.status = status;
  error.mensaje = mensaje;
  return error;
};

const validarVendedorId = (vendedorId) => {
  if (!mongoose.Types.ObjectId.isValid(vendedorId)) {
    throw crearError(400, "ID de vendedor invalido");
  }
};

const { normalizarModalidadesEntrega } = require("./perfilVendedorService");

const formatearPerfil = (perfil, vendedor) => {
  return {
    nombrePublico: perfil?.nombrePublico || vendedor?.nombre || "",
    descripcion: perfil?.descripcion || "",
    facebook: perfil?.facebook || "",
    instagram: perfil?.instagram || "",
    tiktok: perfil?.tiktok || "",
    whatsapp: perfil?.whatsapp || "",
    enlaceLive: perfil?.enlaceLive || "",
    modalidadesEntrega: normalizarModalidadesEntrega(perfil?.modalidadesEntrega)
  };
};

const formatearProducto = (producto) => {
  const productoPlano = producto?.toObject ? producto.toObject() : producto;

  return {
    _id: productoPlano._id,
    codigo: productoPlano.codigo || "",
    nombre: productoPlano.nombre || "",
    descripcion: productoPlano.descripcion || "",
    categoria: productoPlano.categoria || "",
    precio: productoPlano.precio || 0,
    estado: productoPlano.estado || "",
    foto:
      productoPlano.foto ||
      productoPlano.imagen ||
      productoPlano.imagenUrl ||
      productoPlano.urlFoto ||
      ""
  };
};

const obtenerCatalogo = async (vendedorId) => {
  validarVendedorId(vendedorId);
  await expiracion.procesar({ vendedorId });

  const vendedor =
    await catalogoPublicoRepository.buscarVendedorPorId?.(vendedorId);

  if (vendedor && (vendedor.estado !== "activo" || vendedor.rol !== "vendedor" || vendedor.deletedAt || require('../config/verificacionConfig').pendienteNueva(vendedor))) {
    throw crearError(404, "Catalogo no disponible");
  }

  const perfil = await catalogoPublicoRepository.buscarPerfilPorVendedor(
    vendedorId
  );
  const productos =
    await catalogoPublicoRepository.listarProductosActivosPorVendedor(vendedorId);
  const lives =
    await catalogoPublicoRepository.listarLivesPublicosPorVendedor(vendedorId);

  if (!vendedor && !perfil && productos.length === 0 && lives.length === 0) {
    throw crearError(404, "Catalogo no encontrado");
  }

  return {
    perfil: formatearPerfil(perfil, vendedor),
    productos: productos.map((producto) => formatearProducto(producto)),
    lives
  };
};

module.exports = {
  obtenerCatalogo
};
