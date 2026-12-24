const { EventEmitter } = require('node:events');
const crypto = require('node:crypto');
const Live = require('../models/lives');
const Product = require('../models/productos');
const Sender = require('../models/emisorExterno');
const Observation = require('../models/observacionLive');
const Request = require('../models/solicitudApartado');
const inventory = require('../services/inventarioService');
const requests = require('../services/solicitudApartadoService');
const capture = require('../services/solicitudOrigenService').createSolicitudOrigenService();
const policy = require('../services/reservasPruebaPolicy');
const { experimentalFlags } = require('../config/experimentalFlags');
const { detect } = require('./intent');
const log = require('../services/operationalLog');
const { SimulatedProvider, normalize } = require('./provider');
const {TikTokLiveProvider}=require('./tiktokProvider');
const {ControlledTikTokProvider}=require('./controlledTikTokProvider');
const {createLiveChallengeBridge}=require('./liveChallengeBridge');
const { liveCollector } = require('../infra/liveCollector');
const sourceFor=live=>live.cabina?.providerMode==='controlled'?'TIKTOK_CONTROLLED':live.cabina?.providerMode==='tiktok'?'TIKTOK_LIVE':'SIMULATED';
const emptyCounts=()=>({comments:0,likes:0,likeEvents:0,gifts:0,followers:0,viewers:0,errors:0});
const fail = (status, message) => Object.assign(new Error(message), { status, mensaje: message });
const oid = value => {
  if (typeof value !== 'string' || !/^[a-f0-9]{24}$/i.test(value)) throw fail(400, 'Referencia inválida');
  return value;
};
const room = (seller, live) => `cabina:${seller}:${live}`;
function createCabinaService({ createProvider, externalAccess = () => false, observationOnly = false,
  resolveIdentity = async () => { throw fail(403,'Identidad TikTok requerida'); } } = {}) {
  const real = require('../config/liveObservationConfig');
  const purchasing = () => observationOnly && real.reservationsReady();
  const bus = new EventEmitter(), runtimes = new Map(), queues = new Map(), stopping = new Set();
  let indexesReady = null;
  const ensureIndexes = () => {
    if (!indexesReady) {
      indexesReady = Promise.all([Sender, Observation, Request, require('../models/auditoriaComercial')].map(m => m.createIndexes()))
        .catch(e => { indexesReady = null; throw e; });
    }
    return indexesReady;
  };
  const key = (user, liveId) => room(String(user._id), liveId);
  async function authorize(user, liveId, active = false, session) {
    if (observationOnly) {
      if (user?.rol !== 'vendedor' || !externalAccess({vendedorId:String(user._id)})) throw fail(403, 'Vendedor no autorizado para observar LIVE');
      const identity = await resolveIdentity(user, {session});
      const live = await Live.findOne({_id:oid(liveId),vendedorId:user._id}).session(session || null);
      if (!live) throw fail(404, 'Transmisión no disponible');
      if (active && live.estado !== 'activo') throw fail(409, 'La transmisión debe estar activa');
      live.observationIdentity=identity;
      return live;
    }
    const f = experimentalFlags();
    if (process.env.MIO_CABINA_DEMO_UNTIL && Date.now() > Number(process.env.MIO_CABINA_DEMO_UNTIL)) {
      stop(user, liveId); throw fail(503, 'Venció la habilitación privada de la demostración');
    }
    if (!policy.esEntornoPruebasAislado() || f.LIVE_CAPTURE_MODE !== 'simulated' || !f.LIVE_PURCHASE_DETECTION_ENABLED)
      throw fail(503, 'Cabina experimental deshabilitada');
    if (user?.rol !== 'vendedor' || !(await policy(user._id)).habilitada) throw fail(403, 'Vendedor no autorizado');
    const live = await Live.findOne({ _id: oid(liveId), vendedorId: user._id }).session(session || null);
    if (!live) throw fail(404, 'Transmisión no disponible');
    if (active && live.estado !== 'activo') throw fail(409, 'La transmisión debe estar activa');
    return live;
  }
  async function serialized(user, liveId, fn) {
    const k = observationOnly ? 'observation' : key(user, liveId), previous = queues.get(k) || Promise.resolve();
    if (queues.size > 100 && !queues.has(k)) throw fail(429, 'Demasiadas operaciones');
    const next = previous.catch(() => {}).then(fn); queues.set(k, next);
    try { return await next; } finally { if (queues.get(k) === next) queues.delete(k); }
  }
  const runtime = (user, liveId) => runtimes.get(key(user, liveId));
  function fresh(user,live) {
    const mode=observationOnly?'tiktok':live.cabina?.providerMode||'simulated';
    if(mode==='controlled' && experimentalFlags().BUYER_LINKING_MODE!=='experimental')throw fail(503,'Habilita la demostración académica privada');
    const context={handle:observationOnly?live.observationIdentity.handle:live.cabina.handle,vendedorId:String(user._id),liveId:String(live._id)};
    const provider=createProvider?createProvider(context):mode==='controlled'?new ControlledTikTokProvider(context):mode==='tiktok'?new TikTokLiveProvider({...context,authorize:()=>externalAccess(context)===true}):new SimulatedProvider();
    return {provider,actor:user,identity:live.observationIdentity,source:observationOnly?'TIKTOK_LIVE':sourceFor(live),comments:[],seen:new Set(),counts:emptyCounts(),startedAt:new Date().toISOString(),sequence:0,pending:0,rate:{at:Date.now(),n:0},tasks:new Set()};
  }
  function publish(user, liveId, type, data) {
    bus.emit('event', { room: key(user, liveId), type, data, liveId, version: 1 });
  }
  async function products(live, session) {
    const ids = live.cabina?.productosIds || [];
    return Product.find({ vendedorId: live.vendedorId, _id: { $in: ids } }).session(session || null).lean();
  }
  async function snapshot(user, liveId) {
    const live = await authorize(user, liveId);
    if (observationOnly && !purchasing()) {
      const r = runtime(user, liveId);
      if (r && live.estado !== 'activo') await stop(user, liveId);
      return {version:1,observationOnly:true,liveId,estadoLive:live.estado,source:'TIKTOK_LIVE',
        externalCaptureAllowed:!!live.observationIdentity.handle,profileRequired:!live.observationIdentity.handle,
        config:{providerMode:'tiktok',handle:live.observationIdentity.handle || undefined,captura:false},
        connection:r?.provider.status() || {provider:'tiktok',state:'disconnected',retries:0},
        startedAt:r?.startedAt || null,comments:r?.comments || [],
        stats:{...(r?.counts || emptyCounts()),solicitudes:0,reservas:0,reservadoCentavos:0},
        catalogo:[],productosVendedor:[],solicitudes:[],revisionesIdentidad:[]};
    }
    if (observationOnly && live.estado !== 'activo') await stop(user,liveId);
    await require('../services/expiracionReservasService').procesar({ vendedorId: user._id });
    const enabled = await products(live);
    const enabledIds = enabled.map(p => p._id);
    const [pedidosLote, reservasLote] = enabledIds.length
      ? await Promise.all([
          require('../models/pedidos').find({ productoId: { $in: enabledIds }, vendedorId: user._id, canceladoEn: null }).select('productoId estadoPago').lean(),
          Request.find({ productoId: { $in: enabledIds }, vendedorId: user._id, estado: { $in: ['confirmada', 'comprobante_en_revision', 'comprobante_rechazado', 'pagada'] } }).select('productoId').lean(),
        ])
      : [[], []];
    const pedidoPorProd = new Map(pedidosLote.map(x => [String(x.productoId), x]));
    const reservaPorProd = new Set(reservasLote.map(x => String(x.productoId)));
    const catalog = enabled.map(p => {
      const pid = String(p._id);
      const disp = inventory.disponibilidadDe(p, pedidoPorProd.get(pid), reservaPorProd.has(pid));
      return {
        _id: p._id, nombre: p.nombre, codigo: p.codigo, precio: p.precio, foto: p.foto,
        disponibilidad: disp, disponible: disp === 'disponible',
      };
    });
    const availableRaw = await Product.find({ vendedorId: user._id }).select('nombre codigo precio foto categoria estado reservaSolicitudId asignacionPedidoId').limit(201).lean();
    const available = availableRaw.map(p => ({ _id: p._id, nombre: p.nombre, codigo: p.codigo, precio: p.precio, foto: p.foto, categoria: p.categoria || 'General', disponible: p.estado === 'activo' && !p.reservaSolicitudId && !p.asignacionPedidoId }));
    const totalElegibles = await Product.countDocuments({ vendedorId: user._id, estado: 'activo', reservaSolicitudId: null, asignacionPedidoId: null });
    const observations = await Observation.find({ vendedorId: user._id, liveId }).sort({ createdAt: -1 }).limit(200).lean();
    const rows = await Request.find({ vendedorId: user._id, liveId }).sort({ createdAt: -1 }).limit(501).lean();
    if (rows.length > 500 || availableRaw.length > 200) throw fail(503, 'Se requiere paginación para este catálogo o transmisión');
    const byRequest = new Map(rows.map(r => [String(r._id), r]));
    const reviews = observations.map(o => {
      const r = byRequest.get(String(o.solicitudId));
      return { _id: o._id, username: o.username, content: o.content, tipo: o.tipo, motivo: o.motivo,
        productoContextoId: o.productoContextoId, productoId: o.productoId, solicitudId: o.solicitudId,
        revisada: o.revisada, createdAt: o.createdAt, source: o.source || 'SIMULATED',
        pedidoId:r?.pedidoId, estado: r?.estado, producto: r?.productoNombre, codigo: r?.productoCodigo,
        aceptacionModo:r?.aceptacionModo, reclamableHasta:r?.reclamableHasta, precio: r?.precioConfirmado ?? r?.precioRegistrado, venceEn: r?.venceEn, compradorConfirmadoEn: r?.compradorConfirmadoEn || null };
    });
    const reserved = rows.filter(r => ['confirmada', 'comprobante_en_revision', 'comprobante_rechazado'].includes(r.estado));
    const r = runtime(user, liveId);
    const sellerPolicy = await require('../models/perfilVendedor').findOne({vendedorId:user._id}).lean();
    const claims=await require('../models/reclamacionReserva').find({vendedorId:user._id,liveId,estado:'revision'}).select('_id reservaId emisorId usernameAutenticado createdAt').limit(101).lean();
    if(claims.length>100)throw fail(503,'Demasiadas revisiones');
    return { observationOnly, reservationsEnabled:purchasing(), profileRequired:observationOnly && !live.observationIdentity.handle, revisionesIdentidad:claims.map(c=>{const request=byRequest.get(String(c.reservaId));return {_id:c._id,usernameAutenticado:c.usernameAutenticado,usernameObservado:request?.usernameObservado,producto:request?.productoNombre,codigo:request?.productoCodigo,createdAt:c.createdAt};}), politicaReservas:{aceptacionLive:sellerPolicy?.aceptacionLive||'manual',reclamacionHoras:sellerPolicy?.reclamacionHoras||24,codigoSoloLive:Boolean(sellerPolicy?.codigoSoloLive),catalogoScopeLive:sellerPolicy?.catalogoScopeLive||'todos',categoriasLive:sellerPolicy?.categoriasLive||[]}, limiteCatalogoLive:100, totalElegibles, catalogoTruncado:totalElegibles>100, version: 1, liveId, estadoLive: live.estado, source: observationOnly?'TIKTOK_LIVE':sourceFor(live), externalCaptureAllowed: externalAccess({vendedorId:String(user._id),liveId})===true, config: {...(live.cabina?.toObject() || live.cabina || {}),...(observationOnly?{providerMode:'tiktok',handle:live.observationIdentity.handle}: {})},
      catalogo: catalog, productosVendedor: available, solicitudes: reviews,
      connection: r?.provider.status() || { provider: observationOnly?'tiktok':'simulated', state: 'disconnected', retries: 0 },
      startedAt: r?.startedAt || null, comments: r?.comments || [],
      stats: { ...(r?.counts || emptyCounts()), solicitudes: rows.length, reservas: reserved.length,
        reservadoCentavos: reserved.reduce((a, x) => a + Math.round(x.precioConfirmado * 100), 0) } };
  }
  async function configure(user, liveId, data) {
    if (observationOnly && !purchasing()) throw fail(403, 'Observación sin cambios comerciales');
    if (observationOnly && (!data || Object.keys(data).some(k=>!['aceptacionLive','reclamacionHoras','mostrarAgotados','codigoSolo','usarDestacado','captura','productosIds','destacadoId','guardarPreferencias','catalogoScopeLive','categoriasLive'].includes(k)))) throw fail(400,'Configuración no permitida en beta LIVE');
    return serialized(user, liveId, async () => {
      await authorize(user, liveId, true);
      if (!purchasing() && !experimentalFlags().LIVE_CATALOG_POLICY_ENABLED) throw fail(503, 'Políticas deshabilitadas');
      const allowed = ['aceptacionLive', 'reclamacionHoras', 'providerMode', 'handle', 'catalogo', 'canales', 'mostrarAgotados', 'codigoSolo', 'usarDestacado', 'captura', 'productosIds', 'destacadoId', 'guardarPreferencias', 'catalogoScopeLive', 'categoriasLive'];
      if (!data || Object.keys(data).some(k => !allowed.includes(k))) throw fail(400, 'Configuración inválida');
      if(data.aceptacionLive!==undefined && !['manual','automatica'].includes(data.aceptacionLive))throw fail(400,'Modo de aceptación inválido');
      if(data.reclamacionHoras!==undefined && ![12,24,48].includes(data.reclamacionHoras))throw fail(400,'Plazo de reclamación inválido');
      if(data.catalogoScopeLive!==undefined && !['todos','categorias','manual'].includes(data.catalogoScopeLive))throw fail(400,'Alcance de catálogo inválido');
      if(data.categoriasLive!==undefined && (!Array.isArray(data.categoriasLive) || data.categoriasLive.length>50 || data.categoriasLive.some(c=>typeof c!=='string'||!c.trim()||c.length>60)))throw fail(400,'Categorías inválidas');
      if(data.providerMode!==undefined && !['simulated','controlled','tiktok'].includes(data.providerMode))throw fail(400,'Proveedor inválido');
      if(data.providerMode==='controlled' && experimentalFlags().BUYER_LINKING_MODE!=='experimental')throw fail(503,'Demostración académica deshabilitada');
      if(runtime(user,liveId) && (data.providerMode!==undefined || data.handle!==undefined))throw fail(409,'Desconecta antes de cambiar cuenta o proveedor');
      if (data.handle !== undefined && !/^[a-zA-Z0-9_.]{1,80}$/.test(data.handle)) throw fail(400, 'Handle inválido');
      for (const k of ['mostrarAgotados', 'codigoSolo', 'usarDestacado', 'captura']) if (data[k] !== undefined && typeof data[k] !== 'boolean') throw fail(400, 'Opción inválida');
      if (data.catalogo !== undefined && !['completo', 'progresivo', 'oculto'].includes(data.catalogo)) throw fail(400, 'Catálogo inválido');
      if (data.canales !== undefined && !['chat', 'chat_vitrina'].includes(data.canales)) throw fail(400, 'Canal inválido');
      await inventory.transaccion(async session => {
        const live = await authorize(user, liveId, true, session);
        if (data.productosIds !== undefined) {
          if (!Array.isArray(data.productosIds) || data.productosIds.length > 100 || new Set(data.productosIds).size !== data.productosIds.length) throw fail(400, 'Seleccionar hasta 100 productos distintos');
          const ids = data.productosIds.map(oid);
          if (await Product.countDocuments({ _id: { $in: ids }, vendedorId: user._id }).session(session) !== ids.length) throw fail(404, 'Producto no disponible');
          live.cabina.productosIds = ids;
          live.cabina.publicadosIds = live.cabina.publicadosIds.filter(p => ids.includes(String(p)));
          if (live.cabina.destacadoId && !ids.includes(String(live.cabina.destacadoId))) live.cabina.destacadoId = undefined;
        }
        if (data.destacadoId !== undefined) {
          if (data.destacadoId && !live.cabina.productosIds.some(p => String(p) === oid(data.destacadoId))) throw fail(404, 'Producto no habilitado en este LIVE');
          live.cabina.destacadoId = data.destacadoId || undefined;
          if (data.destacadoId && !live.cabina.publicadosIds.some(p => String(p) === data.destacadoId)) live.cabina.publicadosIds.push(data.destacadoId);
        }
        const policyData={};for(const k of ['aceptacionLive','reclamacionHoras'])if(data[k]!==undefined)policyData[k]=data[k];
        if (data.guardarPreferencias === true) {
          if (data.codigoSolo !== undefined) policyData.codigoSoloLive = data.codigoSolo;
          if (data.catalogoScopeLive !== undefined) policyData.catalogoScopeLive = data.catalogoScopeLive;
          if (data.categoriasLive !== undefined) policyData.categoriasLive = data.categoriasLive.map(c => c.trim());
        }
        if(Object.keys(policyData).length)await require('../models/perfilVendedor').findOneAndUpdate({vendedorId:user._id},{$set:policyData},{upsert:true,runValidators:true,session});
        for (const k of allowed.filter(k => !['aceptacionLive','reclamacionHoras','productosIds', 'destacadoId', 'guardarPreferencias', 'catalogoScopeLive', 'categoriasLive'].includes(k))) if (data[k] !== undefined) live.cabina[k] = data[k];
        live.cabina.revision++; await live.save({ session });
      });
      publish(user, liveId, 'config', {}); return snapshot(user, liveId);
    });
  }
  async function connect(user, liveId, data) {
    if (observationOnly && (data?.consentimiento!==true || Object.keys(data).some(k=>k!=='consentimiento'))) throw fail(403,'Autoriza observar tu LIVE de TikTok');
    return serialized(user,liveId,async()=>{
      const live=await authorize(user,liveId,true);
      if (observationOnly) {
        if (!live.observationIdentity.handle) throw fail(409,'Autoriza el acceso a tu username de TikTok desde Conectar LIVE de TikTok');
        for (const [k, other] of runtimes) {
          if (k === key(user,liveId)) continue;
          if (['connecting','connected'].includes(other.provider.status().state)) throw fail(409,'Ya existe otra captura LIVE conectada');
          await other.provider.stop(); runtimes.delete(k);
        }
      }
      if(!observationOnly && live.cabina.providerMode==='tiktok' && externalAccess({vendedorId:String(user._id),liveId,handle:live.cabina.handle})!==true)throw fail(503,'Captura externa bloqueada: falta una vía de acceso permitida');
      let r=runtime(user,liveId);
      if (observationOnly && r && (r.provider.handle!==live.observationIdentity.handle || r.identity.identityId!==live.observationIdentity.identityId || r.identity.identityRevision!==live.observationIdentity.identityRevision)) {
        await stop(user,liveId);runtimes.delete(key(user,liveId));r=null;
      }
      if(!r){
        if(runtimes.size>=50)throw fail(429,'Límite de transmisiones');
        r=fresh(user,live);runtimes.set(key(user,liveId),r);
      }
      if(r.source!=='SIMULATED' && (!r.listener || (purchasing() && !r.bridge))){
          if(r.listener)r.provider.removeListener('event',r.listener);
          const active=()=>runtime(user,liveId)===r && r.provider.status().state==='connected' && (purchasing() || experimentalFlags().BUYER_LINKING_MODE==='experimental') && (!process.env.MIO_CABINA_DEMO_UNTIL || Date.now()<Number(process.env.MIO_CABINA_DEMO_UNTIL));
          if (!observationOnly || purchasing()) r.bridge=createLiveChallengeBridge({provider:r.provider,vendedorId:String(user._id),liveId,enabled:active,
            authorizeEvent:async()=>{const latest=await authorize(r.actor,liveId,true);if(observationOnly && (latest.observationIdentity.identityId!==r.identity.identityId || latest.observationIdentity.identityRevision!==r.identity.identityRevision))throw fail(403,'Identidad cambió');},
            validEvent:event=>event.context?.roomId===r.provider.roomId && event.context?.generation===String(r.provider.generation),source:r.source,platform:r.source==='TIKTOK_CONTROLLED'?'controlled':'tiktok',namespace:r.source==='TIKTOK_CONTROLLED'?'webcast-controlled':'webcast-user-id'});
          r.listener=event=>{
            const task=ingest(observationOnly?r.actor:user,liveId,r,event);r.lastTask=task;r.tasks.add(task);
            task.catch(()=>{r.counts.errors++;}).finally(()=>r.tasks.delete(task));
          };
          r.provider.on('event',r.listener);
      }
      if (observationOnly) r.actor=user;
      try { liveCollector.onConnectRequested({ liveId, sellerId: user._id, captureMode: observationOnly ? 'observationOnly' : (live.cabina?.providerMode === 'simulated' ? 'simulated' : 'normal'), providerMode: observationOnly ? 'tiktok' : (live.cabina?.providerMode || 'simulated'), hasSigner: Boolean(process.env.EULER_API_KEY) }); } catch {}
      try{
        await r.provider.start();
        if(r.provider.roomId && (!observationOnly || purchasing())){
          if(live.cabina.roomId && live.cabina.roomId!==r.provider.roomId)throw fail(409,'La sala cambió; crea otro LIVE en MIO');
          const updated=await Live.updateOne({_id:liveId,vendedorId:user._id,estado:'activo',$or:[{'cabina.roomId':null},{'cabina.roomId':r.provider.roomId}]},{$set:{'cabina.roomId':r.provider.roomId}});
          if(updated.matchedCount!==1)throw fail(409,'Cambió el contexto del LIVE');
        }
        try { liveCollector.onConnected({ liveId, sellerId: user._id, roomId: r.provider.roomId, catalogProductsCount: live.cabina?.productosIds?.length || 0 }); } catch {}
      }catch(e){try { liveCollector.onConnectFailed({ liveId, sellerId: user._id, errorCode: e?.code || 'CONNECTION_FAILED' }); } catch {}; stop(user,liveId);throw e;}
      publish(user,liveId,'connection',{});return snapshot(user,liveId);
    });
  }
  function stop(user,liveId,reason='disconnected'){
    const r=runtime(user,liveId);if (!observationOnly) runtimes.delete(key(user,liveId));
    try { liveCollector.onDisconnected({ liveId, sellerId: user._id, reason, ended: reason === 'ended' }); } catch {}
    let closing=Promise.resolve();
    if(r){r.bridge?.close();r.bridge=undefined;if(r.listener && !observationOnly)r.provider.removeListener('event',r.listener);closing=Promise.resolve(r.provider.stop()).catch(()=>{});stopping.add(closing);closing.finally(()=>stopping.delete(closing));}
    publish(user,liveId,'connection',{state:reason});return closing;
  }
  async function disconnect(user,liveId){await authorize(user,liveId);await stop(user,liveId);return snapshot(user,liveId);}
  async function comment(user, liveId, event) {
    // La observación y la solicitud nacen juntas. Un retry transaccional no emite
    // eventos ni procesa dos veces el efecto comercial.
    if (!observationOnly) await ensureIndexes();
    let outcome = 'observed';
    try {
      const operation = async session => {
        log.liveStep('live_context');
        const live = await authorize(user, liveId, true, session);
        if (observationOnly && (!purchasing() || runtime(user,liveId)?.provider.roomId !== event.context?.roomId || live.cabina.roomId !== event.context?.roomId)) throw fail(403,'Contexto comercial LIVE no vigente');
        const eventKey = crypto.createHash('sha256').update(event.id).digest('hex');
        const old = await Observation.findOne({ vendedorId: user._id, liveId, eventKey }).session(session);
        if (old) { outcome = 'duplicate'; return { duplicate: true, tipo: old.tipo }; }
        // Bloquea la política frente a cambios/finalización concurrentes del LIVE.
        await Live.updateOne({ _id: liveId, estado: 'activo' }, { $inc: { 'cabina.revision': 1 } }, { session });
        log.liveStep('live_catalog');
        const catalog = await products(live, session);
        log.liveStep('live_detection');
        const result = live.cabina.captura ? detect(event.content, catalog, live.cabina.toObject ? live.cabina.toObject() : live.cabina) : { tipo: 'general' };
        log.liveStep('live_detection', result.tipo);
        outcome = result.tipo;
        // La identidad proviene del proveedor interno; username solo es una etiqueta.
        if (['general', 'consulta', 'negacion'].includes(result.tipo)) return result;
        log.liveStep('live_sender');
        const { platform, namespace, externalId } = event.sender;
        const priorSender=await Sender.findOne({vendedorId:user._id,liveId,plataforma:platform,namespace,externalId}).session(session);
        const history=priorSender?.usernameObserved && priorSender.usernameObserved!==event.username ? {$push:{usernameHistory:{username:priorSender.usernameObserved,observedAt:priorSender.lastObservedAt}}} : {};
        const sender = await Sender.findOneAndUpdate({ vendedorId: user._id, liveId, plataforma: platform, namespace, externalId },
          { ...history, $set: { usernameObserved: event.username, lastObservedAt: new Date() }, $setOnInsert: { firstObservedAt: new Date(), status: 'unlinked', revision: 0 } },
          { session, upsert: true, returnDocument: 'after', setDefaultsOnInsert: true });
        const obs = { vendedorId: user._id, liveId, eventKey, emisorId: sender._id, username: event.username,
          content: event.content, source: event.source, tipo: result.tipo, motivo: result.motivo,
          productoContextoId: live.cabina.destacadoId, productoId: result.productoId };
        if (result.tipo === 'clara') {
          log.liveStep('live_inventory');
          const stock = await inventory.consultar(result.productoId, user._id, session);
          log.liveStep('live_inventory', stock?.disponible ? 'available' : 'unavailable');
          if (!stock?.disponible) obs.tipo = 'agotado';
          else {
            // Comprobar duplicado del sujeto sin abortar el resto de la transacción.
            const subject = crypto.createHash('sha256').update(JSON.stringify([platform, namespace, externalId])).digest('hex');
            const previous = await Request.findOne({ vendedorId: user._id, emisorSubjectKey: subject, productoId: result.productoId,
              estado: { $in: ['pendiente', 'confirmada', 'comprobante_en_revision', 'comprobante_rechazado', 'pagada'] } }).session(session);
            if (previous) { obs.tipo = 'duplicada'; obs.motivo = 'Ya existe una solicitud activa de este comprador para la pieza'; }
            else {
              log.liveStep('live_request');
              const req = await capture.crear({ emisorId: String(sender._id), productoId: result.productoId, liveId,
                canalOrigen: 'live', eventoId: `${liveId}:${event.id}` }, user, { session, event });
              log.liveStep('live_request','tentative');
              log.liveStep('live_reservation');
              const profile=await require('../models/perfilVendedor').findOne({vendedorId:user._id}).session(session).lean();
              if(profile?.aceptacionLive==='automatica') {
                await requests.confirmarReserva({_id:req._id,vendedorId:user._id},profile.plazoReservaDias||3,{session,modo:'automatica'});
                outcome = 'confirmed';
              } else outcome = 'pending';
              log.liveStep('live_reservation','tentative');
              obs.solicitudId = req._id;
            }
          }
        }
        if (['agotado','duplicada'].includes(obs.tipo)) outcome = obs.tipo;
        log.liveStep('live_observation');
        await Observation.create([obs], { session });
        return { tipo: obs.tipo, ...(obs.solicitudId ? { reservaEstado: outcome } : {}) };
      };
      const committed = await inventory.transaccion(async session => {
        outcome = 'observed';
        log.liveStep('live_transaction');
        const result = await operation(session);
        log.liveStep('live_commit_attempt','tentative');
        return result;
      });
      log.liveStep('live_commit',outcome);
      return committed;
    } catch (error) { log.liveFailure(error,true); throw error; }
  }
  function ingest(user,liveId,r,event){
    if(event.type!=='comment'||event.source!=='TIKTOK_LIVE')return ingestEvent(user,liveId,r,event);
    return log.withLiveComment(async()=>{
      if(log.context.getStore().liveComment.etapa==='live_received') {
        log.liveStep('live_received'); log.liveStep('live_normalized','accepted');
      }
      try { return await ingestEvent(user,liveId,r,event); }
      catch(error) { log.liveFailure(error); throw error; }
    });
  }
  async function ingestEvent(user,liveId,r,event){
    log.liveStep('live_queue');
    if(r.pending>=20){try{liveCollector.onEventRejectedByLimit({liveId,sellerId:user._id});}catch{}throw fail(429,'Cola llena');}
    if(Date.now()-r.rate.at>1000)r.rate={at:Date.now(),n:0};
    if(++r.rate.n>20){try{liveCollector.onEventRejectedByLimit({liveId,sellerId:user._id});}catch{}throw fail(429,'Máximo 20 eventos por segundo');}
    r.pending++;
    let evTrack = null;
    try { evTrack = liveCollector.onEventReceived({ liveId, sellerId: user._id, type: event.type, payloadBytes: Buffer.byteLength(event.content || '') }); } catch {}
    try{return await serialized(user,liveId,async()=>{
      let procStart;
      try { procStart = liveCollector.onEventStartProcessing({ liveId, sellerId: user._id, enqueuedAt: evTrack?.enqueuedAt }); } catch {}
      log.liveStep('live_context');
      const live=await authorize(user,liveId,true);
      if(runtime(user,liveId)!==r){try{liveCollector.onEventFinished({liveId,sellerId:user._id,startedAt:procStart,type:event.type,terminal:'dropped_local',seenCount:r.seen.size,commentsBufferCount:r.comments.length,pendingTasks:r.tasks.size});}catch{}throw fail(409,'La conexión cambió');}
      if(observationOnly && (live.observationIdentity.handle!==r.provider.handle || live.observationIdentity.identityId!==r.identity.identityId || live.observationIdentity.identityRevision!==r.identity.identityRevision)){try{liveCollector.onEventFinished({liveId,sellerId:user._id,startedAt:procStart,type:event.type,terminal:'dropped_local',seenCount:r.seen.size,commentsBufferCount:r.comments.length,pendingTasks:r.tasks.size});}catch{}throw fail(403,'La identidad TikTok cambió');}
      if(observationOnly && !['connected','ended'].includes(r.provider.status().state)){try{liveCollector.onEventFinished({liveId,sellerId:user._id,startedAt:procStart,type:event.type,terminal:'dropped_local',seenCount:r.seen.size,commentsBufferCount:r.comments.length,pendingTasks:r.tasks.size});}catch{}throw fail(409,'Captura desconectada');}
      if(r.source!==event.source){try{liveCollector.onEventFinished({liveId,sellerId:user._id,startedAt:procStart,type:event.type,terminal:'dropped_local',seenCount:r.seen.size,commentsBufferCount:r.comments.length,pendingTasks:r.tasks.size});}catch{}throw fail(403,'Procedencia de evento incorrecta');}
      if(r.source!=='SIMULATED' && (event.context?.vendedorId!==String(user._id)||event.context?.liveId!==liveId||event.context?.roomId!==r.provider.roomId||event.context?.generation!==String(r.provider.generation)||!Object.isFrozen(event))){try{liveCollector.onEventFinished({liveId,sellerId:user._id,startedAt:procStart,type:event.type,terminal:'dropped_local',seenCount:r.seen.size,commentsBufferCount:r.comments.length,pendingTasks:r.tasks.size});}catch{}throw fail(403,'Evento fuera de contexto');}
      if(r.seen.has(event.id)){log.liveStep('live_dropped','duplicate');try{liveCollector.onEventFinished({liveId,sellerId:user._id,startedAt:procStart,type:event.type,terminal:'duplicated',seenCount:r.seen.size,commentsBufferCount:r.comments.length,pendingTasks:r.tasks.size});}catch{}return {duplicate:true};}
      let result={};
      if(event.type==='comment'){
        if(r.bridge?.isChallenge(event.content)){
          await r.bridge.drain();r.seen.add(event.id);log.liveStep('live_challenge','challenge');try{liveCollector.onEventFinished({liveId,sellerId:user._id,startedAt:procStart,type:event.type,terminal:'dropped_local',seenCount:r.seen.size,commentsBufferCount:r.comments.length,pendingTasks:r.tasks.size});}catch{}return {accepted:true,challenge:true};
        }
        try { result=observationOnly && !purchasing()?{tipo:'general'}:await comment(user,liveId,event); }
        catch(error){if(!observationOnly){try{liveCollector.onEventFinished({liveId,sellerId:user._id,startedAt:procStart,type:event.type,terminal:'failed',seenCount:r.seen.size,commentsBufferCount:r.comments.length,pendingTasks:r.tasks.size});}catch{}throw error;}r.counts.errors++;result={tipo:'error',processingFailed:true};}
        if(result.duplicate){try{liveCollector.onEventFinished({liveId,sellerId:user._id,startedAt:procStart,type:event.type,terminal:'duplicated',seenCount:r.seen.size,commentsBufferCount:r.comments.length,pendingTasks:r.tasks.size});}catch{}return result;}
        const existing=r.comments.findIndex(c=>c.id===event.id);
        if(observationOnly&&!purchasing())log.liveStep('live_dropped','observation_only');
        const traceId=log.context.getStore()?.liveComment?log.context.getStore().requestId:undefined;
        const row={id:event.id,content:event.content,username:event.username,nickname:event.nickname,receivedAt:event.receivedAt,sequence:++r.sequence,tipo:result.tipo,source:event.source,...(traceId?{processingTraceId:traceId}:{})};
        if(existing<0){r.counts.comments++;r.comments.push(row);}else r.comments[existing]=row;
        if(r.comments.length>100)r.comments.shift();
      }
      if(event.type==='like'){r.counts.likes+=event.value;r.counts.likeEvents++;}
      if(event.type==='gift')r.counts.gifts++;
      if(event.type==='follow')r.counts.followers++;
      if(event.type==='viewers')r.counts.viewers=event.value;
      if(event.type==='error')r.counts.errors++;
      if(!result.processingFailed)r.seen.add(event.id);if(r.seen.size>5000)r.seen.delete(r.seen.values().next().value);
      try{liveCollector.onEventFinished({liveId,sellerId:user._id,startedAt:procStart,type:event.type,terminal:result.processingFailed?'failed':(observationOnly&&!purchasing()&&event.type==='comment'?'dropped_local':'completed'),outcome:result.reservaEstado||result.tipo,seenCount:r.seen.size,commentsBufferCount:r.comments.length,pendingTasks:r.tasks.size});}catch{}
      if(event.type==='end' && !observationOnly){await require('../services/liveService').actualizarEstadoLive(liveId,'finalizado',user._id);stop(user,liveId,'ended');}
      publish(user,liveId,event.type==='comment'?'comment':'activity',{});
      return {accepted:true,...result};
    });}finally{r.pending--;}
  }
  async function simulate(user,liveId,raw){
    await authorize(user,liveId,true);const r=runtime(user,liveId);
    if(!r||r.source!=='SIMULATED')throw fail(409,'Conecta el proveedor simulado primero');
    return ingest(user,liveId,r,r.provider.send(normalize(raw)));
  }
  async function controlled(user,liveId,raw){
    await authorize(user,liveId,true);const r=runtime(user,liveId);
    if(!r||r.source!=='TIKTOK_CONTROLLED'||experimentalFlags().BUYER_LINKING_MODE!=='experimental')throw fail(403,'Canal controlado privado no disponible');
    r.provider.inject(raw);return r.lastTask;
  }
  async function linkingContext(vendedorId,liveId){
    const seller=await require('../models/users').findOne({_id:oid(vendedorId),...require('../services/accountRoles').roleFilter('vendedor'),estado:'activo',deletedAt:null});
    if(!seller)throw fail(404,'Contexto no disponible');
    seller.rol='vendedor'; // Proyección interna tras comprobar capacidad persistente; no guardar.
    const r=runtime(seller,liveId);const live=await authorize(observationOnly?r?.actor:seller,liveId,true);
    if(!r||r.provider.status().state!=='connected'||!r.bridge)throw fail(409,'El vendedor debe conectar la captura primero');
    return {source:r.source,platform:r.source==='TIKTOK_CONTROLLED'?'controlled':'tiktok',namespace:r.source==='TIKTOK_CONTROLLED'?'webcast-controlled':'webcast-user-id',roomId:r.provider.roomId};
  }
  async function drain(user,liveId){const r=runtime(user,liveId);if(r)await Promise.allSettled([...r.tasks]);}
  async function review(user, liveId, observationId, data) {
    return serialized(user, liveId, async () => {
      await authorize(user, liveId, true);
      if (!data || !['revisar', 'rechazar'].includes(data.accion) || Object.keys(data).some(k => !['accion', 'productoId'].includes(k))) throw fail(400, 'Revisión inválida');
      await inventory.transaccion(async session => {
        const live = await authorize(user, liveId, true, session);
        const obs = await Observation.findOne({ _id: oid(observationId), vendedorId: user._id, liveId }).select('+emisorId +eventKey').session(session);
        await Live.updateOne({ _id: liveId, estado: 'activo' }, { $inc: { 'cabina.revision': 1 } }, { session });
        if (!obs || obs.revisada || obs.solicitudId || !['ambigua', 'inexistente'].includes(obs.tipo)) throw fail(409, 'Observación no revisable');
        if (data.accion === 'revisar') {
          const productId = oid(data.productoId);
          if (!live.cabina.productosIds.some(p => String(p) === productId)) throw fail(404, 'Producto no habilitado');
          const req = await capture.crear({ emisorId: String(obs.emisorId), productoId: productId, liveId,
            canalOrigen: 'live', eventoId: `${liveId}:review:${obs.eventKey}` }, user, { session });
          obs.solicitudId = req._id; obs.productoId = productId;
        }
        obs.revisada = true; await obs.save({ session });
      });
      publish(user, liveId, 'request', {}); return snapshot(user, liveId);
    });
  }
  async function decide(user, liveId, requestId, action) {
    await authorize(user, liveId);
    if (!['confirmar', 'rechazar'].includes(action)) throw fail(400, 'Acción inválida');
    if (!await Request.exists({ _id: oid(requestId), liveId, vendedorId: user._id, canalOrigen: 'live' })) throw fail(404, 'Solicitud no disponible');
    await requests.resolver(requestId, action, user);
    try { liveCollector.onReservationDecision({ liveId, sellerId: user._id, action }); } catch {}
    publish(user, liveId, 'request', {}); return snapshot(user, liveId);
  }
  async function traditional(user,liveId,requestId,body){await authorize(user,liveId);if(!await Request.exists({_id:oid(requestId),vendedorId:user._id,liveId}))throw fail(404,'Reserva no disponible');await requests.gestionarTradicional(requestId,body,user);publish(user,liveId,'request',{});return snapshot(user,liveId);}
  async function reviewClaim(user,liveId,claimId,body){await authorize(user,liveId);await require('../services/deferredBuyerLinkService').reviewClaim(user,liveId,claimId,body);publish(user,liveId,'request',{});return snapshot(user,liveId);}
  async function enforceAccess() {
    if (!observationOnly) return;
    for (const r of runtimes.values()) {
      if (!['connecting','connected'].includes(r.provider.status().state)) continue;
      const {vendedorId,liveId,handle} = r.provider;
      try {
        if (!externalAccess({vendedorId,liveId,handle})) throw fail(403,'Acceso vencido');
        const live=await authorize(r.actor,liveId,true);
        if (live.observationIdentity.handle!==handle || live.observationIdentity.identityId!==r.identity.identityId || live.observationIdentity.identityRevision!==r.identity.identityRevision) throw fail(403,'La identidad TikTok cambió');
      } catch { await stop({_id:vendedorId},liveId); }
    }
  }
  const close = async () => { const pending=[];for (const r of runtimes.values()){r.bridge?.close();if(r.listener)r.provider.removeListener('event',r.listener);pending.push(Promise.resolve(r.provider.stop()).catch(()=>{}));}runtimes.clear();bus.removeAllListeners();await Promise.all([...pending,...stopping]); };
  return { observationOnly, enforceAccess, authorize, snapshot, configure, connect, disconnect, simulate, controlled, linkingContext, drain, review, reviewClaim, traditional, decide, stop, close, bus,
    resources: () => ({ providers: runtimes.size, queues: queues.size }) };
}
module.exports = { createCabinaService, room };
