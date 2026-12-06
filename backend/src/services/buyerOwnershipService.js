const mongoose = require('mongoose');
const Sender = require('../models/emisorExterno');
const Solicitud = require('../models/solicitudApartado');
const { experimentalFlags } = require('../config/experimentalFlags');
const externalEnabled = () => require('../config/liveObservationConfig').reservationsReady() || experimentalFlags().BUYER_CART_ENABLED && require('./reservasPruebaPolicy').esEntornoPruebasAislado();
const fail = (status, mensaje) => Object.assign(new Error(mensaje), { status });
const legacy = usuarioId => ({ compradorId: usuarioId, ...(mongoose.connection.readyState === 1 ? { emisorId: null } : {}) });
async function filtroComprador(usuarioId, session, bloquear = false) {
  // Las rutas históricas no activan recuperación externa cuando el flag está apagado.
  if (!externalEnabled()) return legacy(usuarioId);
  const filter = { usuarioId, status: 'linked', revokedAt: null,
    'evidence.method': { $in: ['verified_challenge', 'manual_verified', 'known_stable_subject'] }, 'evidence.verifiedAt': { $type: 'date' } };
  const senders = await Sender.find(filter).select('_id vendedorId').session(session || null).lean();
  if (senders.length > 200) throw fail(503, 'Demasiados contextos de identidad para esta operacion');
  if (bloquear) {
    if (!session?.inTransaction()) throw fail(503, 'Se requiere transaccion');
    for (const s of senders) {
      const locked = await Sender.updateOne({ _id: s._id, ...filter }, { $inc: { revision: 1 } }, { session });
      if (locked.matchedCount !== 1) throw fail(409, 'La vinculacion cambio durante la operacion');
    }
  }
  if (!senders.length) return legacy(usuarioId);
  return { $or: [legacy(usuarioId), ...senders.map(s => ({ emisorId: s._id, vendedorId: s.vendedorId, compradorId: null }))] };
}
async function usuarioDeReserva(reserva, session) {
  if (reserva.compradorId && !reserva.emisorId) return reserva.compradorId;
  if (!externalEnabled() || !reserva.emisorId || reserva.compradorId) throw fail(409, 'Titularidad no verificada');
  const sender = await Sender.findOne({ _id: reserva.emisorId, vendedorId: reserva.vendedorId,
    status: 'linked', revokedAt: null, usuarioId: { $type: 'objectId' },
    'evidence.method': { $in: ['verified_challenge', 'manual_verified', 'known_stable_subject'] }, 'evidence.verifiedAt': { $type: 'date' },
  }).session(session || null);
  if (!sender) throw fail(409, 'Titularidad no verificada');
  if (session) {
    await Sender.updateOne({ _id: sender._id, status: 'linked', usuarioId: sender.usuarioId }, { $inc: { revision: 1 } }, { session });
  }
  return sender.usuarioId;
}
async function expirarPropias(usuario) {
  const expiration = require('./expiracionReservasService');
  await expiration.procesar({ compradorId: usuario._id });
  if (!externalEnabled()) return;
  const filter = await filtroComprador(usuario._id);
  if (!filter.$or) return;
  const rows = await Solicitud.find({ ...filter, emisorId: { $exists: true }, estado: { $in: ['confirmada', 'comprobante_rechazado'] } })
    .select('productoId').limit(101).lean();
  if (rows.length > 100) throw fail(503, 'Demasiadas reservas para un solo barrido');
  for (const r of rows) await expiration.procesar({ productoId: r.productoId });
}
module.exports = { filtroComprador, usuarioDeReserva, expirarPropias };
