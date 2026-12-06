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
    whatsapp: perfil?.mostrarWhatsApp === false ? "" : perfil?.whatsapp || "",
    mostrarPrecios: perfil?.mostrarPrecios !== false,
    mostrarWhatsApp: perfil?.mostrarWhatsApp !== false,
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

  if (vendedor && (vendedor.estado !== "activo" || !require('./accountRoles').hasRole(vendedor, 'vendedor') || vendedor.deletedAt || require('../config/verificacionConfig').pendienteNueva(vendedor))) {
    throw crearError(404, "Catalogo no disponible");
  }

  const perfil = await catalogoPublicoRepository.buscarPerfilPorVendedor(
    vendedorId
  );
  const productos =
    await catalogoPublicoRepository.listarProductosActivosPorVendedor(vendedorId);
  const lives =
    await catalogoPublicoRepository.listarLivesPublicosPorVendedor(vendedorId);
  const policy = require('../live/catalogPolicy');
  const context = await policy.current(vendedorId);
  let publicados = productos.map(p => {
    const disponible = p.disponible !== undefined ? p.disponible : p.estado === 'activo';
    return { ...formatearProducto(p), disponible, disponibilidad: p.disponibilidad || (disponible ? 'disponible' : 'reservada'), cantidad: 1, permiteSolicitud: disponible };
  });
  let operacionLive = null;
  if (context?.cabina) {
    const c = context.cabina;
    const candidates = c.catalogo === 'oculto' ? [] : await require('../models/productos').find({
      vendedorId, _id: { $in: (c.productosIds || []).filter(id => policy.visible(c, id)) }, estado: { $ne: 'inactivo' },
    }).limit(101).lean();
    if (candidates.length > 100) throw crearError(503, 'Catálogo demasiado grande');
    publicados = [];
    for (const p of candidates) {
      const stock = await require('./inventarioService').consultar(p._id, vendedorId);
      if (!stock.disponible && !c.mostrarAgotados) continue;
      publicados.push({ ...formatearProducto(p), disponible: stock.disponible, disponibilidad: stock.disponibilidad,
        cantidad: 1, permiteSolicitud: c.canales === 'chat_vitrina' && stock.disponible,
        destacado: String(c.destacadoId) === String(p._id), presentado: (c.publicadosIds || []).some(id => String(id) === String(p._id)) });
    }
    operacionLive = { liveId: context._id, estado: context.estado, source: c.providerMode==='controlled'?'TIKTOK_CONTROLLED':c.providerMode==='tiktok'?'TIKTOK_LIVE':'SIMULATED', catalogo: c.catalogo,
      canales: c.canales, destacado: publicados.find(p => p.destacado) || null };
  }

  if (!vendedor && !perfil && productos.length === 0 && lives.length === 0) {
    throw crearError(404, "Catalogo no encontrado");
  }

  if (perfil?.mostrarPrecios === false) {
    publicados = publicados.map(({ precio, ...producto }) => producto);
    if (operacionLive?.destacado) { const { precio, ...destacado } = operacionLive.destacado; operacionLive.destacado = destacado; }
  }
  return {
    urlCanonica: (() => { try { const u = new URL(process.env.APP_URL); return ['https:', 'http:'].includes(u.protocol) ? new URL(`/catalogo/${vendedorId}`, u.origin).href : null; } catch { return null; } })(),
    perfil: formatearPerfil(perfil, vendedor),
    productos: publicados,
    // Proyección pública explícita. Nunca serializar cabina, IDs de productos ocultos o evidencia.
    lives: lives.map(l => ({ _id: l._id, nombre: l.nombre, descripcion: l.descripcion, fecha: l.fecha, estado: l.estado })),
    operacionLive,
  };
};

module.exports = {
  obtenerCatalogo
};
