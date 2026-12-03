const mongoose = require('mongoose');
const dev = require('./reservasPruebaPolicy');
const { experimentalFlags } = require('../config/experimentalFlags');
const VERSION = 'local-v1';
const error = (status, mensaje) => Object.assign(new Error(mensaje), { status });
const requested = () => process.env.NODE_ENV === 'production' && process.env.COMMERCE_ENABLED === 'true';
function enabled() {
  if (!requested() || process.env.MIO_DEV_PROFILE) return false;
  const flags = experimentalFlags();
  return Object.values(flags).every(value => value === false || value === 'off');
}
// Sin default ni fecha de corte: solo solicitudes nuevas marcadas por el servidor.
const scope = () => ({ commercialVersion: VERSION, esPrueba: false, emisorId: null,
  liveId: null, compradorId: { $type: 'objectId' }, canalOrigen: { $in: ['manual', 'vitrina'] } });
const managed = r => Boolean(r && r.commercialVersion === VERSION && r.esPrueba === false &&
  !r.emisorId && !r.liveId && mongoose.isObjectIdOrHexString(r.compradorId) &&
  ['manual', 'vitrina'].includes(r.canalOrigen));
const canManage = r => dev.esEntornoPruebasAislado() || (enabled() && managed(r));
async function ready() {
  if (!enabled() || mongoose.connection.readyState !== 1)
    throw error(503, 'Operación comercial deshabilitada o base no disponible');
  const hello = await mongoose.connection.db.admin().command({ hello: 1 });
  if (!hello.setName && hello.msg !== 'isdbgrid') throw error(503, 'Las operaciones comerciales requieren transacciones');
}
async function localBuyer(usuarioId, session, { requireBuyerAccess = true } = {}) {
  if (!mongoose.isObjectIdOrHexString(usuarioId)) throw error(403, 'Comprador local inválido');
  const User = require('../models/users');
  const user = await User.exists({ _id: usuarioId, authenticationMode: { $ne: 'external' },
    ...(requireBuyerAccess ? { ...require('./accountRoles').roleFilter('cliente'),
      estado: 'activo', deletedAt: null } : {}) }).session(session || null);
  if (!user) throw error(403, 'Se requiere un comprador local activo');
}
async function reservation(r, session) {
  if (dev.esEntornoPruebasAislado()) return;
  await ready();
  if (!managed(r)) throw error(409, 'Reserva histórica o externa fuera de la habilitación comercial');
  // La baja o cambio de rol del titular no impide al vendedor resolver su reserva.
  // El actor comprador sigue validándose activo en creación/carrito y autenticación.
  await localBuyer(r.compradorId, session, { requireBuyerAccess: false });
}
module.exports = { VERSION, requested, enabled, scope, managed, canManage, ready, localBuyer, reservation };
