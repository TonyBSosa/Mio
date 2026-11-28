const mongoose = require("mongoose");

const resumenRepository = require("../repositories/resumenRepository");

const crearError = (status, mensaje) => {
  const error = new Error(mensaje);
  error.status = status;
  error.mensaje = mensaje;
  return error;
};

const validarIdLive = (liveId) => {
  if (!mongoose.Types.ObjectId.isValid(liveId)) {
    throw crearError(400, "ID de Live invalido");
  }
};

const { construirResumen, calcularTotalPedido } = require('./metricasPolicy');

const obtenerResumenPorLive = async (liveId, vendedorId) => {
  if (liveId === "directa") {
    const pedidos =
      await resumenRepository.listarPedidosDirectosPorVendedor(vendedorId);

    return construirResumen(
      "directa",
      "Ventas directas (sin Live)",
      pedidos
    );
  }

  if (liveId === "todos") {
    const pedidos =
      await resumenRepository.listarTodosPedidosPorVendedor(vendedorId);

    return construirResumen(
      "todos",
      "Resumen general de la tienda",
      pedidos
    );
  }

  validarIdLive(liveId);

  const live = await resumenRepository.buscarLivePorIdYVendedor(
    liveId,
    vendedorId
  );

  if (!live) {
    throw crearError(404, "Live no encontrado");
  }

  const pedidos = await resumenRepository.listarPedidosPorLiveYVendedor(
    liveId,
    vendedorId
  );

  return construirResumen(live._id, live.nombre, pedidos);
};

const id = valor => String(valor?._id || valor || '');
const obtenerIndicadores = async (vendedorId, finDia) => {
  const fin = new Date(finDia);
  if (!finDia || !Number.isFinite(+fin)) throw crearError(400, 'Fin de día inválido');
  const [pedidos, lives] = await Promise.all([
    resumenRepository.listarTodosPedidosPorVendedor(vendedorId), resumenRepository.listarLivesPorVendedor(vendedorId)
  ]);
  const resumen = construirResumen('todos', 'Resumen general de la tienda', pedidos);
  const comparativa = lives.map(live => ({ id: id(live), nombre: live.nombre, estado: live.estado,
    fecha: live.fecha || live.createdAt,
    ...construirResumen(id(live), live.nombre, pedidos.filter(p => id(p.liveId) === id(live))) }));
  const balances = {};
  for (const [periodo, dias] of Object.entries({ hoy: 1, semana: 7, mes: 30, todo: null })) {
    const inicio = +fin - dias * 86400000;
    const ts = p => +new Date(p.createdAt || p.fecha || 0);
    const actuales = dias === null ? pedidos : pedidos.filter(p => ts(p) > 0 && ts(p) >= inicio && ts(p) < +fin);
    const r = construirResumen('', '', actuales);
    const anterior = dias === null ? 0 : construirResumen('', '', pedidos.filter(p => ts(p) >= inicio - dias * 86400000 && ts(p) < inicio)).totalVendido;
    const variacion = dias !== null && anterior > 0 ? (r.totalVendido - anterior) / anterior * 100 : null;
    balances[periodo] = { total: r.totalVendido, cobrado: r.totalPagado, porCobrar: r.totalPendientePago,
      porcentaje: r.porcentajeCobrado, variacion, variacionAbs: variacion === null ? 0 : Math.round(Math.abs(variacion)), cantidad: r.totalPedidos };
  }
  const ventas = new Map(), articulos = new Map(), clientes = new Map();
  for (const p of pedidos) {
    if (p.canceladoEn) continue;
    const total = calcularTotalPedido(p);
    if (p.liveId) { const clave = id(p.liveId), r = ventas.get(clave) || { total: 0, cantidad: 0 }; r.total += total; r.cantidad++; ventas.set(clave, r); }
    const articulo = p.producto || 'Sin producto'; articulos.set(articulo, (articulos.get(articulo) || 0) + (Number(p.cantidad) || 0));
    if (p.clienteId) { const clave = id(p.clienteId); clientes.set(clave, (clientes.get(clave) || 0) + 1); }
  }
  const top = mapa => [...mapa].sort((a, b) => b[1] - a[1])[0];
  const topLive = [...ventas].filter(([,r]) => r.total > 0 || r.cantidad > 0).sort((a,b) => b[1].total - a[1].total || b[1].cantidad - a[1].cantidad)[0]?.[0] || '';
  return { resumen, comparativa, balances, topLiveId: topLive, topArticulo: top(articulos)?.[0] || '', topClienteId: top(clientes)?.[0] || '' };
};

module.exports = {
  obtenerResumenPorLive,
  obtenerIndicadores
};
