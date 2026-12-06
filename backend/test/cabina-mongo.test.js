const { test } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { randomUUID } = require('node:crypto');
const User = require('../src/models/users'), Live = require('../src/models/lives'), Product = require('../src/models/productos');
const Request = require('../src/models/solicitudApartado'), Sender = require('../src/models/emisorExterno');
const Observation = require('../src/models/observacionLive'), Perfil = require('../src/models/perfilVendedor');
const Pedido = require('../src/models/pedidos'), Cliente = require('../src/models/clientes'), Sesion = require('../src/models/sesion');
const { createCabinaService } = require('../src/live/cabinaService');
const uri = process.env.MIO_MONGO_PRUEBAS_URI;
test('Cabina 7.4: Mongo y Socket.IO reales, eventos SIMULADOS', { skip: !uri }, async t => {
  assert.match(uri, /^mongodb:\/\/127\.0\.0\.1:27182\/mio_pruebas_\w+\?replicaSet=mioPruebas$/);
  await mongoose.connect(uri.replace('?replicaSet', '_cabina74?replicaSet'), { autoIndex: false });
  t.after(() => mongoose.disconnect());
  Object.assign(process.env, { NODE_ENV: 'test', RESERVAS_PRUEBA_HABILITADAS: 'true', JWT_SECRET: 'cabina-fixture-only',
    LIVE_CAPTURE_MODE: 'simulated', LIVE_PURCHASE_DETECTION_ENABLED: 'true', LIVE_CATALOG_POLICY_ENABLED: 'true', BUYER_CART_ENABLED: 'true' });
  for (const m of [User, Live, Product, Request, Sender, Observation, Perfil, Pedido, Cliente, Sesion, require('../src/models/auditoriaComercial')]) { await m.createCollection(); await m.createIndexes(); }
  const [seller, other, buyer] = await User.create(['vendedor', 'vendedor', 'cliente'].map((rol, i) => ({ rol, nombre: `Demo74 ${i}`, email: `demo74-${i}@example.invalid`, password: 'fixture', emailVerifiedAt: new Date() })));
  process.env.RESERVAS_PRUEBA_VENDEDORES = `${seller.id},${other.id}`;
  await Perfil.create({ vendedorId: seller._id, nombrePublico: 'Demo Cabina', plazoReservaDias: 3 });
  const live = await Live.create({ vendedorId: seller._id, nombre: 'SIMULADO', estado: 'activo' });
  const foreign = await Live.create({ vendedorId: other._id, nombre: 'OTRO', estado: 'activo' });
  const ps = await Product.create(['BLUSA-01', 'VT002', 'P-TERCERO', 'HOG-001'].map((codigo, i) => ({ vendedorId: seller._id, nombre: codigo, codigo, precio: 100 + i })));
  const foreignProduct = await Product.create({ vendedorId: other._id, nombre: 'Ajeno', precio: 50, codigo: 'AJENO' });
  let cab = createCabinaService(); t.after(() => cab.close());
  require('../src/live/lifecycle').install(cab);
  const cfg = data => cab.configure(seller, live.id, data);
  const event = (content, username = 'ana.demo', id = randomUUID()) => cab.simulate(seller, live.id, { type: 'comment', content, username, id });
  const state = () => cab.snapshot(seller, live.id);
  const obs = async content => (await state()).solicitudes.find(r => r.content === content);
  await t.test('propiedad y flags: no consulta, configuración ni transmisión ajena', async () => {
    await assert.rejects(cab.snapshot(other, live.id), { status: 404 });
    await assert.rejects(cab.snapshot(buyer, live.id), { status: 403 });
    await assert.rejects(cfg({ productosIds: [foreignProduct.id] }), { status: 404 });
    await assert.rejects(cfg({ vendedorId: other.id }), { status: 400 });
    process.env.LIVE_CAPTURE_MODE = 'off'; await assert.rejects(state(), { status: 503 }); process.env.LIVE_CAPTURE_MODE = 'simulated';
    await cfg({ productosIds: ps.map(p => p.id), destacadoId: ps[0].id }); await cab.connect(seller, live.id);
  });
  await t.test('comentario crea solicitud sin registro y sin reservar ni pagar', async () => {
    assert.equal(await User.countDocuments(), 3);
    await event('Mío BLUSA-01');
    const o = await obs('Mío BLUSA-01'); assert.equal(o.estado, 'pendiente'); assert.equal(o.source, 'SIMULATED');
    const r = await Request.findById(o.solicitudId); assert.ok(r.emisorId); assert.equal(r.compradorId, undefined);
    assert.equal((await Product.findById(ps[0]._id)).estado, 'activo'); assert.equal(await Pedido.countDocuments(), 0);
    assert.equal(await User.countDocuments(), 3);
    assert.equal(JSON.stringify(await state()).includes('externalId'), false);
  });
  await t.test('duplicados por ID y sujeto no generan segunda solicitud', async () => {
    const id = randomUUID(); await event('Quiero VT002', 'ana.demo', id); await event('Quiero VT002', 'ana.demo', id);
    await event('Quiero VT002', 'ana.demo');
    assert.equal(await Request.countDocuments({ productoId: ps[1]._id }), 1);
    assert.equal((await state()).solicitudes.some(o => o.tipo === 'duplicada'), true);
  });
  await t.test('contexto destacado inmutable y revisión conservadora', async () => {
    await event('Mío'); const original = await obs('Mío'); assert.equal(String(original.productoContextoId), ps[0].id); assert.equal(original.tipo, 'ambigua');
    await cfg({ destacadoId: ps[2].id }); assert.equal(String((await obs('Mío')).productoContextoId), ps[0].id);
    await cab.review(seller, live.id, String(original._id), { accion: 'revisar', productoId: ps[2].id });
    assert.equal((await obs('Mío')).estado, 'pendiente');
    await assert.rejects(cab.review(other, live.id, String(original._id), { accion: 'rechazar' }), { status: 404 });
  });
  await t.test('preguntas, negaciones y desconocidos; descartar no reserva', async () => {
    const count = await Request.countDocuments();
    await event('¿Quiero HOG-001?'); await event('No quiero HOG-001'); await event('Quiero XYZ999');
    const unknown = await obs('Quiero XYZ999'); assert.equal(unknown.tipo, 'inexistente');
    await cab.review(seller, live.id, String(unknown._id), { accion: 'rechazar' }); assert.equal((await obs('Quiero XYZ999')).revisada, true);
    assert.equal(await Request.countDocuments(), count);
  });
  await t.test('aceptación central y segunda compra agotada; ninguna venta pagada', async () => {
    const o = await obs('Mío BLUSA-01'); await cab.decide(seller, live.id, String(o.solicitudId), 'confirmar');
    assert.equal((await Product.findById(ps[0]._id)).estado, 'apartado');
    assert.equal((await state()).stats.reservas, 1); assert.equal((await state()).stats.reservadoCentavos, 10000);
    await event('Mío BLUSA-01', 'bea.demo'); assert.equal((await state()).solicitudes[0].tipo, 'agotado');
    await assert.rejects(cab.decide(other, foreign.id, String(o.solicitudId), 'confirmar'), { status: 404 });
    await assert.rejects(cab.decide(seller, live.id, String(o.solicitudId), 'confirmar'), { status: 409 });
    assert.equal(await Pedido.countDocuments(), 0);
  });
  await t.test('dos compradores simultáneos: una sola aceptación para última pieza', async () => {
    await Promise.all([event('Mío HOG-001', 'uno.demo'), event('Mío HOG-001', 'dos.demo')]);
    const rows = await Request.find({ productoId: ps[3]._id }); assert.equal(rows.length, 2);
    const results = await Promise.allSettled(rows.map(r => cab.decide(seller, live.id, r.id, 'confirmar')));
    assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
    await cab.decide(seller, live.id, rows.find((r, i) => results[i].status === 'rejected').id, 'rechazar');
  });
  await t.test('manual compite con automática usando el mismo inventario', async () => {
    const c = await Cliente.create({ vendedorId: seller._id, nombre: 'Manual ficticio' });
    const o = (await state()).solicitudes.find(o => o.solicitudId && String(o.productoId) === ps[2].id);
    const results = await Promise.allSettled([
      cab.decide(seller, live.id, String(o.solicitudId), 'confirmar'),
      require('../src/services/pedidoService').crearPedido({ clienteId: c.id, liveId: live.id, productoId: ps[2].id, producto: ps[2].nombre, precio: ps[2].precio, cantidad: 1 }, seller._id),
    ]);
    assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
  });
  await t.test('políticas persistentes y bloqueo backend de canal vitrina', async () => {
    await cfg({ catalogo: 'oculto', canales: 'chat', codigoSolo: true, usarDestacado: true, mostrarAgotados: true });
    await assert.rejects(require('../src/live/catalogPolicy').assertVitrina(ps[1]), { status: 409 });
    const c = (await Live.findById(live._id)).cabina; assert.equal(c.catalogo, 'oculto'); assert.equal(c.codigoSolo, true);
    await cfg({ catalogo: 'progresivo', canales: 'chat_vitrina', destacadoId: ps[1].id });
    await require('../src/live/catalogPolicy').assertVitrina(ps[1]);
  });
  await t.test('likes, espectadores, regalos, seguidores, interrupción y reconexión controlada', async () => {
    for (const [type, value] of [['like', 7], ['viewers', 32], ['gift', 1], ['follow', 1]]) await cab.simulate(seller, live.id, { type, value });
    const s = await state(); assert.equal(s.stats.likes, 7); assert.equal(s.stats.likeEvents, 1); assert.equal(s.stats.viewers, 32); assert.equal(s.stats.gifts, 1); assert.equal(s.stats.followers, 1);
    await cab.simulate(seller, live.id, { type: 'disconnect' }); await assert.rejects(event('Hola'), { status: 400 });
    await cab.simulate(seller, live.id, { type: 'reconnect' }); assert.equal((await state()).connection.retries, 1);
    const reserves = await Request.countDocuments({ estado: 'confirmada' });
    await cab.disconnect(seller, live.id); assert.equal(cab.resources().providers, 0);
    assert.equal(await Request.countDocuments({ estado: 'confirmada' }), reserves); await cab.connect(seller, live.id);
  });
  await t.test('Socket.IO real: sesiones persistidas, salas aisladas y recuperación autorizada', async () => {
    const app = require('express')(); app.use(require('express').json());
    const http = require('node:http').createServer(app);
    const transport = require('../src/live/transport').installCabina(http, app, cab, { origins: ['http://127.0.0.1:4207'] });
    await new Promise(r => http.listen(0, '127.0.0.1', r));
    const url = `http://127.0.0.1:${http.address().port}`;
    const { io } = require('../../frontend/node_modules/socket.io-client');
    const token = await require('../src/services/sessionService').generarToken(seller);
    const tokenOther = await require('../src/services/sessionService').generarToken(other);
    const sockets = [];
    const connect = async token => {
      const s = io(url, { path: '/cabina-socket', transports: ['websocket'], auth: { token }, reconnection: false, autoConnect: false }); sockets.push(s);
      await new Promise((r, j) => { s.once('connect', r); s.once('connect_error', j); s.connect(); }); return s;
    };
    const join = (s, id) => new Promise((resolve, reject) => s.timeout(3000).emit('cabina:join', { liveId: id }, (err, ack) => err ? reject(err) : resolve(ack)));
    try {
      await assert.rejects(connect('invalid'));
      const a = await connect(token), b = await connect(tokenOther);
      assert.equal((await join(a, live.id)).ok, true); assert.equal((await join(b, live.id)).ok, false);
      await new Promise(r => setTimeout(r, 550)); assert.equal((await join(b, foreign.id)).ok, true);
      let leaked = false; b.on('cabina:state', s => { if (s.liveId === live.id) leaked = true; });
      await event('Hola socket', 'ana.demo'); await new Promise(r => setTimeout(r, 200)); assert.equal(leaked, false);
      a.disconnect(); const recovered = await connect(token); assert.equal((await join(recovered, live.id)).state.stats.reservas >= 2, true);
      const call = (path, opts = {}) => fetch(`${url}/api/cabina/${path}`, { ...opts, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...opts.headers } });
      assert.equal((await call(live.id)).status, 200);
      assert.equal((await call(foreign.id)).status, 404);
      assert.equal((await call(live.id, { headers: { Origin: 'https://evil.invalid' } })).status, 403);
      assert.equal((await call(`${live.id}/simulate`, { method: 'POST', body: JSON.stringify({ type: 'comment', content: 'neutral' }) })).status, 200);
      // Revocar la sesión realmente persistida: el heartbeat corta el socket.
      await Sesion.deleteMany({ usuarioId: seller._id });
      await new Promise(r => { if (!recovered.connected) return r(); recovered.once('disconnect', r); setTimeout(r, 3000); });
      assert.equal(recovered.connected, false);
    } finally { for (const s of sockets) s.disconnect(); await transport.close(); }
  });
  await t.test('historial visual acotado, captura desactivable y cola liberada', async () => {
    cab = createCabinaService(); require('../src/live/lifecycle').install(cab);
    await cab.connect(seller, live.id);
    await cfg({ captura: false });
    const count = await Request.countDocuments();
    await event('Mío VT002', 'sin.captura');
    assert.equal(await Request.countDocuments(), count);
    await cfg({ captura: true });
    for (let i = 0; i < 105; i++) {
      if (i % 15 === 0) await new Promise(r => setTimeout(r, 1050));
      await event(`Saludos ficticios ${i}`, 'memoria.demo');
    }
    const s = await state(); assert.equal(s.comments.length, 100);
    assert.equal(s.stats.comments, 106); assert.ok(s.comments[0].sequence > 1);
    assert.equal(cab.resources().queues, 0);
  });
  await t.test('reiniciar adaptador conserva políticas, pendientes y reservas al finalizar LIVE', async () => {
    cab.close();
    cab = createCabinaService(); require('../src/live/lifecycle').install(cab);
    const before = await state(); assert.ok(before.stats.reservas >= 2); assert.equal(before.connection.state, 'disconnected');
    await require('../src/services/liveService').actualizarEstadoLive(live.id, 'finalizado', seller._id);
    const after = await state(); assert.equal(after.stats.reservas, before.stats.reservas); assert.equal(after.config.catalogo, 'progresivo');
    await assert.rejects(cab.connect(seller, live.id), { status: 409 }); assert.equal(cab.resources().providers, 0);
  });
  await t.test('7.7 académico: protocolo controlado -> reserva -> OAuth mock -> desafío -> confirmación persistente, sin red externa',async()=>{
    process.env.BUYER_LINKING_MODE='experimental';
    const {createIdentityService}=require('../src/services/externalIdentityService');
    const Identity=require('../src/models/identidadExterna'),Challenge=require('../src/models/desafioIdentidad');
    for(const m of [Identity,Challenge,require('../src/models/titularEmisor'),require('../src/models/auditoriaIdentidad')]){await m.createCollection();await m.createIndexes();}
    const academicSeller=await User.create({rol:'vendedor',nombre:'Vendedor académico',email:'academic-seller@example.invalid',password:'test-only'});
    process.env.RESERVAS_PRUEBA_VENDEDORES+=','+academicSeller.id;
    await Perfil.create({vendedorId:academicSeller._id,nombrePublico:'Tienda académica',plazoReservaDias:3});
    const academicLive=await Live.create({vendedorId:academicSeller._id,nombre:'Ensayo controlado',estado:'activo'});
    const piece=await Product.create({vendedorId:academicSeller._id,nombre:'Pieza académica',codigo:'ACAD-01',precio:125});
    const academic=createCabinaService();require('../src/live/lifecycle').install(academic);t.after(()=>academic.close());
    await academic.configure(academicSeller,academicLive.id,{providerMode:'tiktok',handle:'academic.test'});
    await assert.rejects(academic.connect(academicSeller,academicLive.id),{status:503});assert.equal(academic.resources().providers,0);
    await academic.configure(academicSeller,academicLive.id,{providerMode:'controlled',handle:'academic.test',productosIds:[piece.id],destacadoId:piece.id,codigoSolo:true});
    await academic.connect(academicSeller,academicLive.id);
    await assert.rejects(academic.configure(academicSeller,academicLive.id,{providerMode:'simulated'}),{status:409});
    await assert.rejects(academic.simulate(academicSeller,academicLive.id,{type:'comment',content:'ACAD-01'}),{status:409});
    let seq=7790000000000000100n;
    const raw=(userId,username,content,id=String(++seq))=>({id,userId,username,content,type:'comment'});
    const first=raw('7790000000000000001','comprador.acad','ACAD-01');
    await academic.controlled(academicSeller,academicLive.id,first);
    assert.equal((await academic.controlled(academicSeller,academicLive.id,first)).duplicate,true);
    await academic.controlled(academicSeller,academicLive.id,raw('7790000000000000002','otro.acad','ACAD-01'));
    let state=await academic.snapshot(academicSeller,academicLive.id);
    const row=state.solicitudes.find(r=>r.username==='comprador.acad'),competitor=state.solicitudes.find(r=>r.username==='otro.acad');
    assert.equal(state.source,'TIKTOK_CONTROLLED');assert.equal(row.source,'TIKTOK_CONTROLLED');
    await academic.decide(academicSeller,academicLive.id,String(row.solicitudId),'confirmar');
    await assert.rejects(academic.decide(academicSeller,academicLive.id,String(competitor.solicitudId),'confirmar'),{status:409});
    const auth=createIdentityService({enabled:()=>true,verifyLoginAssertion:async()=>({proveedor:'tiktok',namespace:'academic-oauth-mock',openId:randomUUID(),username:'comprador.acad',evidence:{method:'provider_verified',reference:randomUUID(),verifiedAt:new Date()}})});
    const login=await auth.authenticate({});const actor=await User.findById(login._id);
    const links=require('../src/services/buyerLiveLinkService').createBuyerLiveLinkService({context:academic.linkingContext});
    const express=require('express'),app=express();app.use(express.json());
    app.use('/api/buyer-live-link',require('../src/routes/buyerLiveLinkRoutes').createBuyerLiveLinkRoutes(links,{origins:['http://127.0.0.1:4207']}));
    app.use('/api/carrito',require('../src/routes/carritoRoutes'));
    const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));t.after(()=>new Promise(r=>server.close(r)));
    const call=async(path,method='GET',body,token=login.token,origin='http://127.0.0.1:4207')=>{const r=await fetch('http://127.0.0.1:'+server.address().port+'/api'+path,{method,headers:{Authorization:'Bearer '+token,Origin:origin,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,data:await r.json().catch(()=>null)};};
    const path='/buyer-live-link/'+academicSeller.id;
    assert.equal((await call('/carrito')).data.vendedores.length,0);
    assert.equal((await call(path)).data.linked,false);
    const localToken=await require('../src/services/sessionService').generarToken(buyer);
    assert.equal((await call(path+'/challenge','POST',{},localToken)).status,403);
    assert.equal((await call(path+'/challenge','POST',{handle:'comprador.acad',usuarioId:actor.id})).status,400);
    assert.equal((await call(path+'/challenge','POST',{},login.token,'https://wrong.test')).status,403);
    const challenge=await call(path+'/challenge','POST',{});assert.equal(challenge.status,200);
    assert.equal(challenge.data.source,'TIKTOK_CONTROLLED');assert.ok(challenge.data.code);
    await academic.controlled(academicSeller,academicLive.id,raw('7790000000000000002','otro.acad',challenge.data.code));
    assert.equal((await call(path)).data.linked,false);
    await academic.controlled(academicSeller,academicLive.id,raw(first.userId,first.username,challenge.data.code));
    assert.equal((await call(path)).data.linked,true);
    assert.equal((await call(path+'/challenge','POST',{})).data.alreadyLinked,true);
    const cart=await call('/carrito');assert.equal(cart.data.vendedores.length,1);assert.equal(cart.data.vendedores[0].reservas.length,1);
    const body={vendedorId:academicSeller.id,reservaIds:[String(row.solicitudId)]};
    const quote=await call('/carrito/revisar','POST',body);assert.equal(quote.status,200);assert.equal(quote.data.totalCentavos,12500);
    const orders=await Pedido.countDocuments();const confirm=await call('/carrito/confirmar','POST',body);assert.equal(confirm.status,200);assert.equal(confirm.data.pagoGenerado,false);
    assert.equal((await call('/carrito/confirmar','POST',body)).data.repetida,true);assert.equal(await Pedido.countDocuments(),orders);
    state=await academic.snapshot(academicSeller,academicLive.id);assert.ok(state.solicitudes.find(r=>String(r.solicitudId)===String(row.solicitudId)).compradorConfirmadoEn);
    await academic.disconnect(academicSeller,academicLive.id);await academic.connect(academicSeller,academicLive.id);
    assert.equal((await academic.controlled(academicSeller,academicLive.id,first)).duplicate,true);
    await assert.rejects(academic.controlled(other,academicLive.id,first),{status:404});
    await require('../src/services/liveService').actualizarEstadoLive(academicLive.id,'finalizado',academicSeller._id);
    assert.equal((await call('/carrito')).data.vendedores[0].reservas[0].estadoPago,'pendiente');
    assert.equal((await require('../src/services/inventarioService').consultar(piece._id,academicSeller._id)).disponible,false);
    assert.equal(academic.resources().providers,0);assert.equal(academic.resources().queues,0);
    const report={measuredAt:new Date().toISOString(),result:'PASSED',transport:'CONTROLLED_PROTOCOL_EVENTS',oauth:'MOCK_PROVIDER_ASSERTION',database:'REAL_ISOLATED_REPLICA_SET',http:'REAL_LOOPBACK',externalCapture:false,checks:['seller_connect','exact_webcast_id','purchase_detection','deduplication','reservation_acceptance','oversell_prevention','oauth_session_required','challenge_copy_rejected','same_sender_challenge_link','own_cart_only','buyer_confirmation_idempotent_unpaid','seller_sees_confirmation','disconnect_reconnect','seller_isolation','live_end_persistence_inventory','resource_cleanup']};
    require('node:fs').writeFileSync(require('node:path').resolve(__dirname,'../../docs/integracion/academic-flow-7.7.1.json'),JSON.stringify(report,null,2)+'\n');
    process.env.BUYER_LINKING_MODE='off';
  });

});
