const repository = require('../repositories/expiracionReservasRepository');
const reloj = require('./reloj');
const commerce = require('./comercioPolicy');
const { esEntornoPruebasAislado } = require('./reservasPruebaPolicy');

const liveBeta = require('../config/liveObservationConfig');
const filtroVencidas = corte => ({
  ...(liveBeta.reservationsReady() ? {$and:[{$or:[liveBeta.scope(),...(commerce.enabled()?[commerce.scope()]:[])]}]} : commerce.enabled() ? commerce.scope() : { esPrueba: true }), comprobanteRecibidoEn: null,
  $or: [
    { estado: 'confirmada', venceEn: { $lte: corte } },
    { estado: 'comprobante_rechazado', corregirHasta: { $lte: corte } },
  ],
});

const expirarUna = async (id, corte = reloj.ahora()) => {
  if (!esEntornoPruebasAislado() && !commerce.enabled() && !liveBeta.reservationsReady()) return null;
  if (commerce.enabled()) await commerce.ready();
  return repository.transaccion(async session => {
    const filtro = { _id: id, ...filtroVencidas(corte) };
    const solicitud = await repository.buscar(filtro, session);
    if (!solicitud) return null; // Otro proceso ya venció/revisó esta reserva.
    const producto = await repository.buscarProducto(solicitud, session);
    const tienePedido = await repository.tienePedido(solicitud, session);
    let inventarioLiberado = false;
    let motivoLiberacion = 'referencia_distinta_o_producto_ausente';
    if (tienePedido) motivoLiberacion = 'pedido_asociado';
    else if (producto && String(producto.reservaSolicitudId) === String(solicitud._id)) {
      motivoLiberacion = 'estado_producto_no_apartado';
      if (producto.estado === 'apartado') {
        const liberado = await repository.liberarProducto(solicitud, session, corte);
        if (!liberado) throw Object.assign(new Error('Cambió el bloqueo de inventario. Reintentá la consulta.'), { status: 409 });
        inventarioLiberado = true;
        motivoLiberacion = 'liberado';
      }
    }
    const resultado = await repository.guardar(filtro, {
      estado: 'expirada', expiradoEn: corte, inventarioLiberado, motivoLiberacion,
    }, session);
    if (!resultado) throw Object.assign(new Error('Cambió el estado de la reserva. Reintentá la consulta.'), { status: 409 });
    return resultado;
  });
};

const procesar = async (alcance = {}) => {
  if (!esEntornoPruebasAislado() && !commerce.enabled() && !liveBeta.reservationsReady()) return { expiradas: 0, liberadas: 0, omitido: true };
  const corte = reloj.ahora();
  // Solo criterios construidos por el servidor; nunca filtros arbitrarios del body.
  const filtro = filtroVencidas(corte);
  for (const campo of ['productoId', 'vendedorId', 'compradorId']) {
    if (alcance[campo]) filtro[campo] = alcance[campo];
  }
  let expiradas = 0;
  let liberadas = 0;
  try {
    // Límite de trabajo por petición; si queda trabajo, falla cerrado y se reintenta.
    for (let lote = 0; lote < 10; lote++) {
      const candidatas = await repository.listarCandidatas(filtro);
      if (!candidatas.length) return { expiradas, liberadas, omitido: false };
      for (const candidata of candidatas) {
        const resultado = await expirarUna(candidata._id, corte);
        if (resultado) { expiradas++; if (resultado.inventarioLiberado) liberadas++; }
      }
    }
    if (await repository.existen(filtro)) throw Object.assign(new Error('Quedan reservas por actualizar. Reintentá la consulta.'), { status: 503 });
    return { expiradas, liberadas, omitido: false };
  } catch (error) {
    if (error.status) throw error;
    throw Object.assign(new Error('No se pudo verificar el vencimiento de las reservas. Disponibilidad temporalmente no disponible.'), { status: 503 });
  }
};

module.exports = { procesar, expirarUna };
