const crypto = require('node:crypto');
const Sender = require('../models/emisorExterno');
const User = require('../models/users');
const Live = require('../models/lives');
const Perfil = require('../models/perfilVendedor');
const Solicitud = require('../models/solicitudApartado');
const Audit = require('../models/auditoriaComercial');
const inventory = require('./inventarioService');
const policy = require('./reservasPruebaPolicy');
const { experimentalFlags } = require('../config/experimentalFlags');
const id = value => {
  if (typeof value !== 'string' || !/^[a-f0-9]{24}$/i.test(value)) throw Object.assign(new Error('Referencia invalida'), { status: 400 });
  return value;
};
const hash = data => crypto.createHash('sha256').update(JSON.stringify(data)).digest('hex');
const fail = (status, mensaje) => Object.assign(new Error(mensaje), { status });
function createSolicitudOrigenService({ enabled = () => {
  const f = experimentalFlags(); return f.LIVE_PURCHASE_DETECTION_ENABLED && f.LIVE_CAPTURE_MODE === 'simulated';
} } = {}) {
  async function crear(datos, vendedor, contexto = {}) {
    const real = require('../config/liveObservationConfig');
    const betaLive = real.reservationsReady() && contexto.event?.source === 'TIKTOK_LIVE' && Object.isFrozen(contexto.event) && datos.canalOrigen === 'live' && contexto.session?.inTransaction();
    if (!betaLive && (!enabled() || !policy.esEntornoPruebasAislado())) throw fail(503, 'Captura comercial experimental deshabilitada');
    if (vendedor?.rol !== 'vendedor' || (!betaLive && !(await policy(vendedor._id)).habilitada)) throw fail(403, 'Vendedor no autorizado');
    if (Object.keys(datos).some(k => !['emisorId', 'productoId', 'liveId', 'canalOrigen', 'eventoId'].includes(k))) throw fail(400, 'Campos de captura no permitidos');
    const emisorId = id(datos.emisorId), productoId = id(datos.productoId);
    if (!['manual', 'live'].includes(datos.canalOrigen)) throw fail(400, 'Canal invalido');
    if (datos.eventoId !== undefined && (typeof datos.eventoId !== 'string' || !datos.eventoId || datos.eventoId.length > 512)) throw fail(400, 'Evento invalido');
    if (datos.canalOrigen === 'live' && !datos.liveId) throw fail(400, 'LIVE obligatorio');
    if (datos.liveId) id(datos.liveId);
    if (!contexto.session) await Solicitud.createIndexes();
    try {
      const ejecutar = async session => {
        const seller = await User.findOne({ _id: vendedor._id, ...require('./accountRoles').roleFilter('vendedor'), estado: 'activo', deletedAt: null }).select('nombre').session(session);
        if (!seller) throw fail(403, 'Vendedor no autorizado');
        const sender = await Sender.findOne({ _id: emisorId, vendedorId: vendedor._id }).select('+externalId').session(session);
        if (!sender) throw fail(404, 'Emisor no encontrado');
        if (sender.status === 'revoked' || sender.revokedAt) throw fail(403, 'Emisor revocado');
        if (betaLive && (sender.plataforma !== 'tiktok' || sender.namespace !== 'webcast-user-id' || sender.externalId !== contexto.event.sender?.externalId || contexto.event.context?.liveId !== datos.liveId || contexto.event.context?.vendedorId !== String(vendedor._id))) throw fail(403, 'Evento fuera de contexto');
        if (String(sender.liveId || '') !== String(datos.liveId || '')) throw fail(409, 'Contexto LIVE distinto');
        if (datos.liveId && !await Live.exists({ _id: datos.liveId, vendedorId: vendedor._id,
          ...(datos.canalOrigen === 'live' ? { estado: 'activo' } : {}) }).session(session)) throw fail(404, 'LIVE no disponible');
        const subject = hash([sender.plataforma, sender.namespace, sender.externalId]);
        const event = datos.eventoId ? hash([String(vendedor._id), sender.plataforma, sender.namespace, datos.eventoId]) : undefined;
        if (event) {
          const previous = await Solicitud.findOne({ vendedorId: vendedor._id, origenEventKey: event }).session(session);
          if (previous) {
            if (String(previous.productoId) !== productoId || String(previous.emisorId) !== emisorId) throw fail(409, 'Evento contradictorio');
            return previous.toJSON();
          }
        }
        const estado = await inventory.consultar(productoId, vendedor._id, session);
        if (!estado) throw fail(404, 'Producto no encontrado');
        if (!estado.disponible) throw fail(409, 'Producto no disponible');
        const perfil = await Perfil.findOne({ vendedorId: vendedor._id }).session(session).lean();
        const [request] = await Solicitud.create([{ emisorId, emisorSubjectKey: subject, origenEventKey: event,
          comentarioId: contexto.event?.id, comentadoEn: contexto.event?.receivedAt ? new Date(contexto.event.receivedAt) : new Date(),
          // La etiqueta no participa en la identidad ni sustituye al sujeto Webcast.
          usernameObservado: sender.usernameObserved, compradorNombre: sender.usernameObserved || 'Comprador de LIVE',
          ...(betaLive ? {commercialVersion:real.VERSION,esPrueba:true} : {}),
          productoId, vendedorId: vendedor._id, liveId: datos.liveId, canalOrigen: datos.canalOrigen,
          productoNombre: estado.producto.nombre, productoCodigo: estado.producto.codigo || '',
          tiendaNombre: perfil?.nombrePublico || seller.nombre, precioRegistrado: estado.producto.precio, estado: 'pendiente',
        }], { session });
        await Audit.create([{ tipo: 'solicitud_origen', actorId: vendedor._id, vendedorId: vendedor._id,
          entidadId: request._id, reservaIds: [request._id], fecha: new Date() }], { session });
        return request.toJSON();
      };
      if (contexto.session && !contexto.session.inTransaction()) throw fail(503, 'Transacción requerida');
      return contexto.session ? await ejecutar(contexto.session) : await inventory.transaccion(ejecutar);
    } catch (e) {
      if (e.code === 11000) throw fail(409, 'Solicitud o evento duplicado; consultar antes de repetir');
      throw e;
    }
  }
  return Object.freeze({ crear });
}
module.exports = { createSolicitudOrigenService };
