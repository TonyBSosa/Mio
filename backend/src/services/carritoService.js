const crypto = require('node:crypto');
const Solicitud = require('../models/solicitudApartado');
const Confirmation = require('../models/confirmacionCompra');
const Audit = require('../models/auditoriaComercial');
const User = require('../models/users');
const inventory = require('./inventarioService');
const ownership = require('./buyerOwnershipService');
const reloj = require('./reloj');
const policy = require('./reservasPruebaPolicy');
const commerce = require('./comercioPolicy');
const { experimentalFlags } = require('../config/experimentalFlags');
const fail = (status, mensaje) => Object.assign(new Error(mensaje), { status });
const id = v => {
  if (typeof v !== 'string' || !/^[a-f0-9]{24}$/i.test(v)) throw fail(400, 'Referencia invalida');
  return v.toLowerCase();
};
const cents = precio => {
  const amount = Math.round(precio * 100);
  if (!Number.isFinite(precio) || precio < 0 || !Number.isSafeInteger(amount) || Math.abs(precio * 100 - amount) > 0.000001)
    throw fail(409, 'Precio reservado no representable; requiere revision');
  return amount;
};
const sum = values => values.reduce((total, n) => {
  if (!Number.isSafeInteger(total + n)) throw fail(409, 'Total fuera del limite seguro'); return total + n;
}, 0);
const line = s => ({ reservaId: s._id, productoId: s.productoId, producto: s.productoNombre,
  codigo: s.productoCodigo, cantidad: 1, precioCentavos: s.precioConfirmado === undefined
    ? (s.precioRegistrado === undefined ? null : cents(s.precioRegistrado)) : cents(s.precioConfirmado),
  venceEn: s.venceEn, compradorConfirmadoEn: s.compradorConfirmadoEn || null,
  solicitadoEn: s.createdAt, reservadoEn: s.confirmadoEn, liveId: s.liveId || null,
  estadoPago: s.estado === 'pagada' ? 'pagado' : 'pendiente', estadoEntrega: s.estadoEntrega || null,
  esPrueba: Boolean(s.esPrueba), canalOrigen: s.canalOrigen || 'vitrina',
  confirmacionCompraId: s.confirmacionCompraId || null, estado: s.estado,
  etapa: s.estado === 'confirmada' ? (s.compradorConfirmadoEn ? 'pendiente_pago' : 'reserva_activa') : s.estado,
});
function createCarritoService({ enabled = () => experimentalFlags().BUYER_CART_ENABLED } = {}) {
  const liveBeta = require('../config/liveObservationConfig');
  const gate = async (usuario, readOnly = false) => {
    if (readOnly && liveBeta.reservationsReady()) {
      if (usuario?.rol !== 'cliente' || !await User.exists({_id:usuario._id,...require('./accountRoles').roleFilter('cliente'),estado:'activo',deletedAt:null})) throw fail(403,'Comprador no disponible');
      return;
    }
    if (commerce.enabled()) { await commerce.ready(); await commerce.localBuyer(usuario?._id); }
    else if (!enabled() || !policy.esEntornoPruebasAislado()) throw fail(503, 'Carrito experimental deshabilitado');
    if (usuario?.rol !== 'cliente') throw fail(403, 'Solo el comprador puede consultar su carrito');
  };
  const ownFilter = async (...args) => {
    const own = await ownership.filtroComprador(...args);
    return commerce.enabled() ? { $and: [own, commerce.scope()] } : own;
  };
  async function actor(usuario, session) {
    const valid = await User.findOneAndUpdate({ _id: usuario._id, ...require('./accountRoles').roleFilter('cliente'), ...(commerce.enabled() ? { authenticationMode: { $ne: 'external' } } : {}), estado: 'activo', deletedAt: null },
      { $inc: { __v: 1 } }, { session, returnDocument: 'after' });
    if (!valid) throw fail(403, 'Comprador no disponible');
  }
  async function consultar(usuario) {
    await gate(usuario, true);
    if (!await User.exists({ _id: usuario._id, ...require('./accountRoles').roleFilter('cliente'), ...(commerce.enabled() && !liveBeta.reservationsReady() ? { authenticationMode: { $ne: 'external' } } : {}), estado: 'activo', deletedAt: null })) throw fail(403, 'Comprador no disponible');
    await ownership.expirarPropias(usuario);
    const own = await ownership.filtroComprador(usuario._id);
    const filter = liveBeta.reservationsReady() ? {$and:[own,{$or:[liveBeta.scope(),...(commerce.enabled()?[commerce.scope()]:[])]}]} : await ownFilter(usuario._id);
    const rows = await Solicitud.find(filter).sort({ createdAt: 1 }).limit(501).lean();
    if (rows.length > 500) throw fail(503, 'Carrito demasiado grande; se requiere paginacion');
    const groups = new Map();
    const pedidos = await require('../models/pedidos').find({ _id: { $in: rows.map(s => s.pedidoId).filter(Boolean) },
      reservaSolicitudId: { $in: rows.map(s => s._id) } }).select('vendedorId reservaSolicitudId estadoEntrega').lean();
    for (const s of rows) {
      const pedido = pedidos.find(p => String(p._id) === String(s.pedidoId) && String(p.vendedorId) === String(s.vendedorId) && String(p.reservaSolicitudId) === String(s._id));
      if (pedido) s.estadoEntrega = pedido.estadoEntrega;
    }
    for (const s of rows) {
      const key = String(s.vendedorId);
      if (!groups.has(key)) groups.set(key, { vendedorId: s.vendedorId, tienda: s.tiendaNombre, reservas: [], solicitudesPendientes: [], historico: [], totalActivoCentavos: 0 });
      const group = groups.get(key);
      if (s.estado === 'pendiente') { group.solicitudesPendientes.push({ ...line(s), solicitudId: s._id, reservada: false }); continue; }
      const l = line(s);
      if (['confirmada', 'comprobante_en_revision', 'comprobante_rechazado'].includes(s.estado)) {
        cents(s.precioConfirmado); group.reservas.push(l);
      }
      else group.historico.push(l);
    }
    for (const g of groups.values()) g.totalActivoCentavos = sum(g.reservas.map(s => s.precioCentavos));
    return { moneda: 'HNL', vendedores: [...groups.values()], calculadoEn: reloj.ahora(), fuente: 'reservas_existentes', bolsaSinReserva: false };
  }
  function selection(datos) {
    if (!datos || Object.keys(datos).some(k => !['vendedorId', 'reservaIds'].includes(k))) throw fail(400, 'Solo se admiten referencias de reservas');
    const sellerId = id(datos.vendedorId);
    if (!Array.isArray(datos.reservaIds) || datos.reservaIds.length < 1 || datos.reservaIds.length > 50) throw fail(400, 'Seleccionar entre 1 y 50 reservas');
    const ids = datos.reservaIds.map(id).sort();
    if (new Set(ids).size !== ids.length) throw fail(400, 'Reservas repetidas en la seleccion');
    return { sellerId, ids };
  }
  async function confirmar(datos, usuario) {
    await gate(usuario); const { sellerId, ids } = selection(datos);
    await ownership.expirarPropias(usuario);
    await Promise.all([Confirmation, Audit].map(m => m.createIndexes()));
    const key = crypto.createHash('sha256').update(JSON.stringify(ids)).digest('hex');
    try {
      return await inventory.transaccion(async session => {
        await actor(usuario, session);
        const own = await ownFilter(usuario._id, session, true);
        const rows = await Solicitud.find({ _id: { $in: ids }, vendedorId: sellerId, ...own }).session(session).lean();
        if (rows.length !== ids.length) throw fail(404, 'Seleccion de reservas no disponible');
        const previous = await Confirmation.findOne({ compradorId: usuario._id, vendedorId: sellerId, conjuntoKey: key }).session(session).lean();
        if (previous) return presentConfirmation(previous, rows, true);
        const ahora = reloj.ahora();
        for (const r of rows) {
          if (r.estado !== 'confirmada' || !r.venceEn || new Date(r.venceEn) <= ahora || r.confirmacionCompraId ||
              r.pedidoId || r.comprobanteActualId || r.comprobanteRecibidoEn || !await inventory.mantieneReserva(r, session))
            throw fail(409, 'Una reserva ya no admite confirmacion');
        }
        const lineas = rows.map(r => ({ reservaId: r._id, cantidad: 1, precioCentavos: cents(r.precioConfirmado) }));
        const [confirmation] = await Confirmation.create([{ compradorId: usuario._id, vendedorId: sellerId, conjuntoKey: key,
          lineas, totalCentavos: sum(lineas.map(l => l.precioCentavos)), confirmadoEn: ahora }], { session });
        for (const r of rows) {
          const result = await Solicitud.updateOne({ _id: r._id, ...own, estado: 'confirmada', confirmacionCompraId: null,
            venceEn: { $gt: ahora }, pedidoId: null, comprobanteActualId: null, comprobanteRecibidoEn: null },
          { $set: { confirmacionCompraId: confirmation._id, compradorConfirmadoEn: ahora } }, { session });
          if (result.matchedCount !== 1) throw fail(409, 'La reserva cambio durante la confirmacion');
        }
        await Audit.create([{ tipo: 'confirmacion_comprador', actorId: usuario._id, vendedorId: sellerId,
          entidadId: confirmation._id, reservaIds: rows.map(r => r._id), fecha: ahora }], { session });
        return presentConfirmation(confirmation.toObject(), rows, false);
      });
    } catch (e) { if (e.code === 11000) throw fail(409, 'Confirmacion concurrente; consultar antes de repetir'); throw e; }
  }
  async function revisar(datos, usuario) {
    await gate(usuario); const { sellerId, ids } = selection(datos); await ownership.expirarPropias(usuario);
    return inventory.transaccion(async session => {
      await actor(usuario, session);
      const own = await ownFilter(usuario._id, session, true);
      const rows = await Solicitud.find({ _id: { $in: ids }, vendedorId: sellerId, ...own }).session(session).lean();
      if (rows.length !== ids.length) throw fail(404, 'Selección no disponible');
      for (const r of rows) if (r.estado !== 'confirmada' || r.compradorConfirmadoEn || !r.venceEn || new Date(r.venceEn) <= reloj.ahora() ||
        r.comprobanteActualId || r.comprobanteRecibidoEn || r.pedidoId || !await inventory.mantieneReserva(r, session)) throw fail(409, 'Una reserva ya no admite confirmación');
      return { vendedorId: sellerId, reservaIds: ids, lineas: rows.map(line), moneda: 'HNL',
        totalCentavos: sum(rows.map(r => cents(r.precioConfirmado))), calculadoEn: reloj.ahora(), pagoGenerado: false };
    });
  }
  async function cancelar(datos, usuario) {
    await gate(usuario); const { sellerId, ids } = selection(datos);
    await ownership.expirarPropias(usuario);
    await Audit.createIndexes();
    return inventory.transaccion(async session => {
      await actor(usuario, session);
      const own = await ownFilter(usuario._id, session, true);
      const rows = await Solicitud.find({ _id: { $in: ids }, vendedorId: sellerId, ...own }).session(session).lean();
      if (rows.length !== ids.length) throw fail(404, 'Seleccion de reservas no disponible');
      const changed = [];
      for (const r of rows) {
        if (r.estado === 'cancelada') continue;
        if (!['pendiente', 'confirmada'].includes(r.estado) || r.pedidoId || r.comprobanteActualId || r.comprobanteRecibidoEn)
          throw fail(409, 'Una reserva no se puede cancelar');
        if (r.estado === 'confirmada' && !await inventory.liberarSolicitud(r, session)) throw fail(409, 'No se pudo liberar la reserva');
        const updated = await Solicitud.updateOne({ _id: r._id, ...own, estado: r.estado },
          { $set: { estado: 'cancelada', canceladoEn: reloj.ahora() } }, { session });
        if (updated.matchedCount !== 1) throw fail(409, 'La reserva cambio durante la cancelacion');
        changed.push(r._id);
      }
      if (changed.length) await Audit.create([{ tipo: 'cancelacion_comprador', actorId: usuario._id, vendedorId: sellerId,
        entidadId: changed[0], reservaIds: changed, fecha: reloj.ahora() }], { session });
      return { canceladas: changed.length, reservaIds: ids };
    });
  }
  return Object.freeze({ consultar, revisar, confirmar, cancelar });
}
function presentConfirmation(c, rows, repetida) {
  const now = reloj.ahora();
  const active = rows.filter(r => ['comprobante_en_revision', 'comprobante_rechazado'].includes(r.estado) ||
    (r.estado === 'confirmada' && r.venceEn && new Date(r.venceEn) > now));
  return { confirmacionId: c._id, vendedorId: c.vendedorId, lineas: c.lineas, totalCentavos: c.totalCentavos,
    totalActivoCentavos: sum(active.map(r => cents(r.precioConfirmado))),
    estadosReservas: rows.map(r => ({ reservaId: r._id, estado: r.estado, venceEn: r.venceEn })),
    confirmadoEn: c.confirmadoEn, pagoGenerado: false, repetida, tipo: 'confirmacion_comprador' };
}
module.exports = { createCarritoService };
