const { Server } = require('socket.io');
const express = require('express');
const auth = require('../middlewares/authMiddleware');
const role = require('../middlewares/roleMiddleware');
const { room } = require('./cabinaService');
// DEV conserva loopback. Render monta explícitamente solo observación autenticada.
function installCabina(server, app, service, { origins, observationOnly = false }) {
  if (observationOnly && service.observationOnly !== true) throw new Error('Servicio de observación requerido');
  const local = req => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress) &&
    !req.headers['x-forwarded-for'] && (!req.headers.origin || origins.includes(req.headers.origin));
  const router = express.Router();
  const permitted = req => observationOnly
    ? (!req.headers.origin || origins.includes(req.headers.origin)) : local(req);
  router.use((req, res, next) => permitted(req) ? next() : res.sendStatus(403));
  router.use(auth, role('vendedor'), (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  const actor = req => observationOnly ? {_id:req.usuario._id,rol:req.usuario.rol,liveSessionId:req.sesionId} : req.usuario;
  const handle = fn => async (req, res) => {
    try { res.json(await fn(req)); } catch (e) { res.status(e.status || 503).json({ mensaje: e.status ? e.message : 'Operación no disponible; actualiza el estado', ...(e.status && e.code ? { errorCode: e.code } : {}) }); }
  };
  router.get('/:liveId', handle(r => service.snapshot(actor(r), r.params.liveId)));
  router.post('/:liveId/connect', handle(r => service.connect(actor(r), r.params.liveId, r.body)));
  router.post('/:liveId/disconnect', handle(r => service.disconnect(actor(r), r.params.liveId)));
  if (observationOnly && require('../config/liveObservationConfig').reservationsEnabled()) {
    router.patch('/:liveId/config', handle(r => service.configure(actor(r), r.params.liveId, r.body)));
    router.post('/:liveId/requests/:id', handle(r => service.decide(actor(r), r.params.liveId, r.params.id, r.body?.accion)));
  }
  if (!observationOnly) {
    router.patch('/:liveId/config', handle(r => service.configure(r.usuario, r.params.liveId, r.body)));
    router.post('/:liveId/controlled', handle(r => service.controlled(r.usuario, r.params.liveId, r.body)));
    router.post('/:liveId/simulate', handle(r => service.simulate(r.usuario, r.params.liveId, r.body)));
    router.post('/:liveId/reviews/:id', handle(r => service.review(r.usuario, r.params.liveId, r.params.id, r.body)));
    router.post('/:liveId/requests/:id', handle(r => service.decide(r.usuario, r.params.liveId, r.params.id, r.body?.accion)));
    router.post('/:liveId/claims/:id', handle(r=>service.reviewClaim(r.usuario,r.params.liveId,r.params.id,r.body)));
    router.post('/:liveId/traditional/:id',handle(r=>service.traditional(r.usuario,r.params.liveId,r.params.id,r.body)));
  }
  app.use('/api/cabina', router);
  const io = new Server(server, { path: '/cabina-socket', serveClient: false, maxHttpBufferSize: 8192,
    cors: { origin: origins }, allowRequest: (req, cb) => cb(null, permitted(req)),
    // Revalidamos sesión y propiedad en cada reconexión; no recuperar salas sin autorización.
    connectionStateRecovery: undefined });
  async function authenticate(socket) {
    const req = { headers: { authorization: `Bearer ${socket.handshake.auth?.token || ''}` } };
    await new Promise((resolve, reject) => {
      const rejectAuth = () => reject(new Error('Sesión inválida o vencida'));
      auth(req, { status: () => ({ json: rejectAuth }) }, resolve).catch(rejectAuth);
    });
    if (req.usuario?.rol !== 'vendedor') throw new Error('Solo vendedores');
    return actor(req);
  }
  io.use(async (socket, next) => {
    try {
      if (io.engine.clientsCount > 100) throw new Error('Capacidad alcanzada');
      socket.data.user = await authenticate(socket); next();
    } catch { next(new Error('Acceso no autorizado')); }
  });
  io.on('connection', socket => {
    let busy = false, lastJoin = 0;
    socket.on('cabina:join', async (body, ack) => {
      if (typeof ack !== 'function' || busy || Date.now() - lastJoin < 500) return;
      busy = true; lastJoin = Date.now();
      try {
        const user = await authenticate(socket);
        const liveId = body?.liveId;
        const state = await service.snapshot(user, liveId);
        // Un socket solo observa un LIVE; nunca se acepta sellerId ni nombre de sala.
        for (const r of socket.rooms) if (r !== socket.id) await socket.leave(r);
        await socket.join(room(String(user._id), liveId));
        socket.data.liveId = liveId; socket.data.user = user;
        ack({ ok: true, state });
      } catch { ack({ ok: false, mensaje: 'Transmisión no disponible' }); }
      finally { busy = false; }
    });
  });
  let ticking = false;
  // Snapshot autorizado cada 2 s: reconcilia manuales, vencimientos y decisiones
  // realizadas por rutas existentes. No hay dependencia de entrega exact-once.
  async function refresh() {
    if (ticking) return; ticking = true;
    try {
      if (observationOnly) await service.enforceAccess();
      const states = new Map();
      for (const socket of io.sockets.sockets.values()) {
        try {
          const user = await authenticate(socket);
          if (!socket.data.liveId) continue;
          const k = room(String(user._id), socket.data.liveId);
          if (!socket.rooms.has(k)) throw new Error('Sala no autorizada');
          if (!states.has(k)) states.set(k, await service.snapshot(user, socket.data.liveId));
          socket.emit('cabina:state', states.get(k));
        } catch { socket.disconnect(true); }
      }
    } finally { ticking = false; }
  }
  const interval = setInterval(() => { void refresh(); }, 2000); interval.unref();
  // Invalidación posterior al commit; el snapshot autorizado lleva datos comerciales.
  const changed = () => { void refresh(); };
  service.bus.on('event', changed);
  return { io, close: async () => { clearInterval(interval); service.bus.off('event', changed); await service.close(); await new Promise(r => io.close(r)); } };
}
module.exports = { installCabina };
