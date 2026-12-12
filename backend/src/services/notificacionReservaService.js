const { createHash, randomUUID } = require('node:crypto');
const mongoose = require('mongoose');
const Aviso = require('../models/notificacionReserva');
const User = require('../models/users');
const Solicitud = require('../models/solicitudApartado');
const log = require('./operationalLog');
const { validoEmail } = require('../config/correoConfig');
const enabled = () => process.env.COMMERCIAL_RESERVATION_EMAIL_ENABLED === 'true';
const elegible = u => require('./credentialService').vigente(u) &&
  require('./accountRoles').hasRole(u, 'cliente') && validoEmail(u.email) && Number.isFinite(+u.emailVerifiedAt) && +u.emailVerifiedAt > 0;
const hash = u => createHash('sha256').update(String(u._id) + ':' + u.email.trim().toLowerCase()).digest('hex');
let indices;
async function asegurarIndices() {
  if (!enabled()) return;
  if (!indices) indices = Aviso.createIndexes().catch(e => { indices = undefined; throw e; });
  return indices;
}
// La aceptación y su pendiente se confirman o revierten juntas. Nunca enviar en una transacción.
async function registrar(reserva, session) {
  if (!enabled() || !reserva.compradorId || reserva.emisorId) return;
  const u = await User.findById(reserva.compradorId).session(session).lean();
  if (!elegible(u)) return;
  const requestId = log.context.getStore()?.requestId;
  await Aviso.updateOne({ reservaId: reserva._id }, { $setOnInsert: {
    reservaId: reserva._id, compradorId: u._id, vendedorId: reserva.vendedorId,
    destinatarioHash: hash(u), verificadoEn: u.emailVerifiedAt,
    estado: 'pendiente', intentos: 0, proximoIntento: reserva.confirmadoEn,
    correlacion: /^[a-f0-9-]{36}$/i.test(requestId || '') ? requestId : randomUUID(),
  } }, { upsert: true, session, runValidators: true });
}
function crearProcesador({ enviar = (...args) => require('./correoService').enviarReservaAceptada(...args),
  ahora = () => require('./reloj').ahora(), escribir = log.write } = {}) {
  const informar = (estado, codigo) => escribir(['desconocido','fallido'].includes(estado) ? 'warning' : 'info',
    'mail', 'notification_' + estado, { category: 'external', codigo });
  async function procesarUno() {
    if (!enabled()) return false;
    const fecha = ahora();
    // Preparar no inicia SMTP/HTTPS. Un envío abandonado es ambiguo: jamás reenviarlo.
    await Aviso.updateMany({ estado: 'preparando', bloqueoHasta: { $lte: fecha } },
      { $set: { estado: 'pendiente', proximoIntento: fecha }, $unset: { claim: 1, bloqueoHasta: 1 } });
    const stale = await Aviso.updateMany({ estado: 'enviando', bloqueoHasta: { $lte: fecha } },
      { $set: { estado: 'desconocido' }, $unset: { claim: 1, bloqueoHasta: 1 } });
    if (stale.modifiedCount) informar('desconocido');
    const claim = randomUUID();
    const aviso = await Aviso.findOneAndUpdate({ estado: 'pendiente', proximoIntento: { $lte: fecha }, intentos: { $lt: 3 } },
      { $set: { estado: 'preparando', claim, bloqueoHasta: new Date(+fecha + 120000) } },
      { returnDocument: 'after', sort: { proximoIntento: 1 } }).select('+destinatarioHash +claim').lean();
    if (!aviso) return false;
    return log.context.run({ requestId: aviso.correlacion }, async () => {
      const propio = { _id: aviso._id, claim };
      const terminar = async (estado, extra = {}, codigo) => {
        const resultado = await Aviso.updateOne({ ...propio, estado: { $in: ['preparando','enviando'] } },
          { $set: { estado, ...extra }, $unset: { claim: 1, bloqueoHasta: 1 } });
        if (resultado.modifiedCount) informar(estado, codigo);
      };
      const [reserva, u] = await Promise.all([
        Solicitud.findOne({ _id: aviso.reservaId, compradorId: aviso.compradorId, vendedorId: aviso.vendedorId }).lean(),
        User.findById(aviso.compradorId).lean(),
      ]);
      if (!reserva || reserva.estado !== 'confirmada' || !reserva.venceEn || +reserva.venceEn <= +ahora() ||
          !elegible(u) || hash(u) !== aviso.destinatarioHash || +u.emailVerifiedAt !== +aviso.verificadoEn) {
        await terminar('omitido'); return true;
      }
      // CAS invalida preparadores vencidos. Sólo el dueño del lease puede iniciar un intento.
      const iniciado = await Aviso.updateOne({ ...propio, estado: 'preparando', bloqueoHasta: { $gt: ahora() } },
        { $set: { estado: 'enviando' }, $inc: { intentos: 1 } });
      if (!iniciado.modifiedCount) return true;
      let resultado;
      try { resultado = await enviar(u.email, String(aviso._id)); }
      catch (error) {
        const tipo = error?.deliveryDisposition;
        const estado = tipo === 'temporary' && aviso.intentos + 1 < 3 ? 'pendiente' :
          tipo === 'permanent' || tipo === 'temporary' ? 'fallido' : 'desconocido';
        await terminar(estado, estado === 'pendiente'
          ? { proximoIntento: new Date(+ahora() + (aviso.intentos ? 300000 : 60000)) } : {}, error?.code);
        return true;
      }
      // Una respuesta no reconocida no acredita aceptación.
      await terminar(resultado?.simulated === true ? 'simulado' :
        resultado?.accepted?.includes(u.email) ? 'aceptado' : 'desconocido');
      return true;
    });
  }
  return { procesarUno };
}
let timer;
function start() {
  if (!enabled() || timer) return;
  let busy = false, errorRegistrado = false;
  const worker = crearProcesador();
  const tick = async () => {
    if (busy || !enabled() || mongoose.connection.readyState !== 1) return;
    busy = true;
    try {
      await asegurarIndices();
      for (let i = 0; i < 5 && await worker.procesarUno(); i++);
      errorRegistrado = false;
    } catch {
      if (!errorRegistrado) log.write('error', 'worker', 'notification_failed', { category: 'persistencia' });
      errorRegistrado = true;
    } finally { busy = false; }
  };
  timer = setInterval(tick, 15000); timer.unref();
  return () => { clearInterval(timer); timer = undefined; };
}
module.exports = { enabled, asegurarIndices, registrar, crearProcesador, start };
