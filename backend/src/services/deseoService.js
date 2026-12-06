const mongoose = require("mongoose");
const repo = require("../repositories/deseoRepository");
const error = (status, mensaje) =>
  Object.assign(new Error(mensaje), { status, mensaje });
const validar = (id) => {
  if (!mongoose.isObjectIdOrHexString(id))
    throw error(400, "Referencia invalida");
};
const comprador = (u) => {
  if (u?.rol !== "cliente")
    throw error(403, "Solo compradores pueden guardar deseos");
};
const paginaValida = (valor = 1) => {
  const pagina = Number(valor);
  if (!Number.isSafeInteger(pagina) || pagina < 1 || pagina > 100000) throw error(400, 'Pagina invalida');
  return pagina;
};
module.exports = {
  perfil: async (u, valor) => {
    comprador(u);
    const pagina = paginaValida(valor);
    const { filas, total } = await repo.perfil(u._id, pagina);
    const politica = require('../live/catalogPolicy');
    const contextos = new Map();
    const articulos = [];
    for (const fila of filas) {
      const p = fila.productoId, v = fila.vendedorId;
      let visible = p && v && v.estado === 'activo' && !v.deletedAt && p.estado !== 'inactivo' && String(p.vendedorId) === String(v._id);
      if (visible) {
        const id = String(v._id);
        if (!contextos.has(id)) contextos.set(id, await politica.current(v._id));
        const c = contextos.get(id);
        visible = !c?.cabina || politica.visible(c.cabina, p._id);
      }
      articulos.push({
        _id: String(fila._id), productoId: p ? String(p._id) : null,
        nombre: visible ? p.nombre : 'Artículo no disponible',
        codigo: visible ? p.codigo : undefined,
        tienda: v && !v.deletedAt && v.estado === 'activo' ? v.nombre : 'Tienda no disponible',
        vendedorId: visible ? String(v._id) : undefined,
      });
    }
    return { articulos, total, pagina };
  },
  listar: async (u, vendedorId) => {
    comprador(u);
    validar(vendedorId);
    const filas = await repo.propios(u._id, vendedorId);
    if (filas.length > 2000) throw error(503, "Lista demasiado grande");
    return { productoIds: filas.map((f) => String(f.productoId)) };
  },
  guardar: async (u, productoId) => {
    comprador(u);
    validar(productoId);
    const p = await repo.producto(productoId);
    const tienda = p && await repo.tienda(p.vendedorId);
    if (!p || !tienda || require("../config/verificacionConfig").pendienteNueva(tienda))
      throw error(404, "Articulo no disponible en la vitrina");
    const politica = require('../live/catalogPolicy');
    const contexto = await politica.current(p.vendedorId);
    if (contexto?.cabina && !politica.visible(contexto.cabina, p._id)) throw error(404, 'Articulo no disponible en la vitrina');
    await repo.guardar({
      compradorId: u._id,
      vendedorId: p.vendedorId,
      productoId: p._id,
    });
    return { guardado: true, productoId: String(p._id) };
  },
  quitar: async (u, productoId) => {
    comprador(u);
    validar(productoId);
    await repo.quitar(u._id, productoId);
    return { guardado: false, productoId };
  },
  vendedor: async (u, pagina = 1) => {
    if (u?.rol !== "vendedor") throw error(403, "Solo vendedores");
    pagina = Number(pagina);
    if (!Number.isSafeInteger(pagina) || pagina < 1 || pagina > 100000)
      throw error(400, "Pagina invalida");
    return repo.vendedor(u._id, pagina);
  },
};
