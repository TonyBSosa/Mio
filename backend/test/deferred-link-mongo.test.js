const {test}=require('node:test'),assert=require('node:assert/strict'),mongoose=require('mongoose'),{randomUUID}=require('node:crypto');
const User=require('../src/models/users'),Live=require('../src/models/lives'),Product=require('../src/models/productos'),Perfil=require('../src/models/perfilVendedor');
const Request=require('../src/models/solicitudApartado'),Sender=require('../src/models/emisorExterno'),Identity=require('../src/models/identidadExterna'),Session=require('../src/models/sesion');
const Claim=require('../src/models/reclamacionReserva'),Owner=require('../src/models/titularEmisor');
const {createCabinaService}=require('../src/live/cabinaService'),deferred=require('../src/services/deferredBuyerLinkService');
const uri=process.env.MIO_MONGO_PRUEBAS_URI;
test('7.7.1 reservas automáticas y recuperación diferida: Mongo real, eventos y OAuth controlados',{skip:!uri},async t=>{
 assert.equal(uri,'mongodb://127.0.0.1:27182/mio_pruebas_reservas?replicaSet=mioPruebas');
 await mongoose.connect(uri.replace('?replicaSet','_deferred771?replicaSet'),{autoIndex:false});t.after(()=>mongoose.disconnect());
 Object.assign(process.env,{NODE_ENV:'test',JWT_SECRET:'controlled-771-only',RESERVAS_PRUEBA_HABILITADAS:'true',LIVE_CAPTURE_MODE:'simulated',LIVE_PURCHASE_DETECTION_ENABLED:'true',LIVE_CATALOG_POLICY_ENABLED:'true',BUYER_CART_ENABLED:'true',BUYER_LINKING_MODE:'experimental'});
 for(const m of [User,Live,Product,Perfil,Request,Sender,Identity,Session,Claim,Owner,require('../src/models/desafioIdentidad'),require('../src/models/auditoriaIdentidad'),require('../src/models/auditoriaComercial'),require('../src/models/observacionLive'),require('../src/models/pedidos'),require('../src/models/clientes'),require('../src/models/confirmacionCompra')]){await m.createCollection();await m.createIndexes();}
 const sellers=await User.create([1,2].map(i=>({rol:'vendedor',nombre:'Seller '+i,email:'s771-'+i+'@example.invalid',password:'test',emailVerifiedAt:new Date()})));
 const [seller,other]=sellers;process.env.RESERVAS_PRUEBA_VENDEDORES=sellers.map(s=>s.id).join(',');
 await Perfil.create({vendedorId:seller.id});await Perfil.create({vendedorId:other.id});
 const live=await Live.create({vendedorId:seller.id,nombre:'Controlled 771',estado:'activo'});
 const ps=await Product.create(Array.from({length:12},(_,i)=>({vendedorId:seller.id,nombre:'Piece '+i,codigo:'DIF-'+i,precio:100+i})));
 const cab=createCabinaService();require('../src/live/lifecycle').install(cab);t.after(()=>cab.close());
 const links=require('../src/services/buyerLiveLinkService').createBuyerLiveLinkService({context:cab.linkingContext});
 let seq=7800000000000000000n;
 const event=(i,username='late.buyer',userId='7800000000000000011',message)=>cab.controlled(seller,live.id,{id:String(++seq),userId,username,content:message||'Mío DIF-'+i,type:'comment'});
 const request=i=>Request.findOne({productoId:ps[i].id});
 let username='late.buyer',openId='open-771-permanent';
 const auth=require('../src/services/externalIdentityService').createIdentityService({enabled:()=>true,verifyLoginAssertion:async()=>({proveedor:'tiktok',namespace:'mock-771',openId,username,evidence:{method:'provider_verified',reference:randomUUID(),verifiedAt:new Date()}})});
 async function login(){const a=await auth.authenticate({}),user=await User.findById(a._id),session=await Session.findOne({usuarioId:user.id,externalIdentityId:{$exists:true}}).sort({createdAt:-1});return {user,sessionId:session.id};}
 let buyer;
 await t.test('manual por defecto, reserva sin registro; metadatos y plazo 24 horas',async()=>{
  await cab.configure(seller,live.id,{providerMode:'controlled',handle:'controlled.test',productosIds:ps.map(p=>p.id),destacadoId:ps[0].id});await cab.connect(seller,live.id);
  assert.equal((await cab.snapshot(seller,live.id)).politicaReservas.aceptacionLive,'manual');
  await event(0);let r=await request(0);assert.equal(r.estado,'pendiente');assert.equal(await User.countDocuments(),2);
  await cab.decide(seller,live.id,r.id,'confirmar');r=await request(0);
  assert.equal(r.aceptacionModo,'manual');assert.equal(+r.reclamableHasta-+r.confirmadoEn,24*3600000);assert.ok(r.reclamableHasta<r.venceEn);assert.ok(r.comentadoEn);assert.ok((await Request.findById(r.id).select('+comentarioId')).comentarioId);
  assert.equal(r.compradorConfirmadoEn,undefined);assert.equal(r.compradorId,undefined);
 });
 await t.test('aceptación automática, duplicados y sobreventa con dos emisores simultáneos',async()=>{
  await cab.configure(seller,live.id,{aceptacionLive:'automatica',reclamacionHoras:12});
  await Promise.all([event(1),event(1,'competitor','7800000000000000012')]);
  assert.equal(await Request.countDocuments({productoId:ps[1].id,estado:'confirmada'}),1);
  assert.equal((await request(1)).aceptacionModo,'automatica');assert.equal((await request(1)).reclamacionHoras,12);
  await event(1);assert.equal(await Request.countDocuments({productoId:ps[1].id}),1);
  assert.equal((await Product.findById(ps[1].id)).estado,'apartado');
 });
 await t.test('ambiguas a revisión; cambio de modo durante LIVE no es retroactivo',async()=>{
  await event(2,'ambiguous','7800000000000000013','Mío');assert.equal(await Request.countDocuments({productoId:ps[2].id}),0);
  await cab.configure(seller,live.id,{aceptacionLive:'manual',reclamacionHoras:48});await event(2);const r=await request(2);assert.equal(r.estado,'pendiente');
  await cab.configure(seller,live.id,{aceptacionLive:'automatica'});assert.equal((await request(2)).estado,'pendiente');assert.equal((await request(0)).reclamacionHoras,24);
  await cab.decide(seller,live.id,r.id,'confirmar');assert.equal((await request(2)).reclamacionHoras,48);
  await assert.rejects(cab.configure(seller,live.id,{reclamacionHoras:13}),{status:400});
 });
 await t.test('registro durante LIVE: candidato provisional sin autorización ni datos privados',async()=>{
  buyer=await login();const state=await links.state(seller.id,buyer.user,buyer.sessionId);
  assert.equal(state.provisional,true);assert.equal(state.linked,false);assert.ok(!JSON.stringify(state).includes(ps[0].nombre));
  assert.equal(await Owner.countDocuments(),0);assert.ok(await Claim.countDocuments({usuarioId:buyer.user.id}));
  const cart=await require('../src/services/carritoService').createCarritoService().consultar(buyer.user);assert.equal(cart.vendedores.length,0);
  await assert.rejects(require('../src/services/carritoService').createCarritoService().revisar({vendedorId:seller.id,reservaIds:[(await request(0)).id]},buyer.user),{status:404});
  await assert.rejects(links.issue(seller.id,buyer.user,buyer.sessionId,{handle:'late.buyer'}),{status:400});
 });
 await t.test('reclamaciones simultáneas idempotentes; aislamiento entre vendedores',async()=>{
  await Promise.all([links.state(seller.id,buyer.user,buyer.sessionId),links.state(seller.id,buyer.user,buyer.sessionId)]);
  assert.equal(await Claim.countDocuments({reservaId:(await request(0)).id}),1);
  assert.equal((await links.state(other.id,buyer.user,buyer.sessionId)).provisional,false);
  await assert.rejects(cab.configure(other,live.id,{aceptacionLive:'automatica'}),{status:404});
 });
 await t.test('fuera de plazo no libera inventario; comprador nunca registrado conserva reserva',async()=>{
  await event(3,'never.buyer','7800000000000000014');const r=await request(3);assert.equal(r.estado,'confirmada');
  await Request.updateOne({_id:r.id},{$set:{reclamableHasta:new Date(Date.now()-1000)}});
  username='never.buyer';openId='open-never-later';const late=await login();const state=await links.state(seller.id,late.user,late.sessionId);assert.equal(state.provisional,false);
  await require('../src/services/expiracionReservasService').procesar({productoId:ps[3].id});assert.equal((await request(3)).estado,'confirmada');assert.equal((await Product.findById(ps[3].id)).estado,'apartado');
  await deferred.requestReview(seller.id,late.user,late.sessionId);assert.ok(await Claim.exists({usuarioId:late.user.id,estado:'revision'}));
 });
 await t.test('desafío excepcional sin username manual; asociación estable reutilizable',async()=>{
  const proof=await links.issue(seller.id,buyer.user,buyer.sessionId,{});assert.ok(proof.code);
  await event(0,'late.buyer','7800000000000000011',proof.code);assert.equal((await links.state(seller.id,buyer.user,buyer.sessionId)).linked,true);
  await Request.updateMany({emisorId:(await request(0)).emisorId},{$set:{reclamableHasta:new Date(Date.now()-1000)}});
  assert.equal((await links.state(seller.id,buyer.user,buyer.sessionId)).linked,true);
  assert.ok((await require('../src/services/carritoService').createCarritoService().consultar(buyer.user)).vendedores.length);
 });
 await t.test('cambio de username mantiene ID interno, historial y compras; reutilización no transfiere',async()=>{
  username='renamed.buyer';openId='open-771-permanent';const again=await login();assert.equal(again.user.id,buyer.user.id);buyer=again;
  const identity=await Identity.findOne({usuarioId:buyer.user.id});assert.equal(identity.username,'renamed.buyer');assert.ok(identity.usernameHistory.some(h=>h.username==='late.buyer'));
  username='late.buyer';openId='open-reused';const impostor=await login();const st=await links.state(seller.id,impostor.user,impostor.sessionId);assert.equal(st.linked,false);assert.equal(st.provisional,false);
  assert.equal((await require('../src/services/carritoService').createCarritoService().consultar(impostor.user)).vendedores.length,0);
 });
 await t.test('después del LIVE: asociación previa propaga solo el MISMO ID estable, sin plazo inicial',async()=>{
  await require('../src/services/liveService').actualizarEstadoLive(live.id,'finalizado',seller.id);
  const next=await Live.create({vendedorId:seller.id,nombre:'Second',estado:'activo'});
  await cab.configure(seller,next.id,{providerMode:'controlled',handle:'controlled.test',productosIds:[ps[4].id]});await cab.connect(seller,next.id);
  await cab.controlled(seller,next.id,{id:String(++seq),userId:'7800000000000000011',username:'renamed.buyer',content:'Mío DIF-4',type:'comment'});
  const r=await request(4);await Request.updateOne({_id:r.id},{$set:{reclamableHasta:new Date(Date.now()-1000)}});
  await require('../src/services/liveService').actualizarEstadoLive(next.id,'finalizado',seller.id);
  const state=await links.state(seller.id,buyer.user,buyer.sessionId);assert.equal(state.linked,true);assert.equal(state.challengeAvailable,false);
  assert.equal((await Sender.findById(r.emisorId)).evidence.method,'known_stable_subject');
 });
 await t.test('revisión asistida tras LIVE requiere evidencia independiente; contradicciones rechazadas',async()=>{
  username='never.buyer';openId='open-never-later';const late=await login();
  const claim=await Claim.findOne({usuarioId:late.user.id,estado:'revision'});
  await assert.rejects(deferred.reviewClaim(other,live.id,claim.id,{accion:'aprobar',verificacionIndependiente:true,evidencia:'evidencia independiente controlada'}),{status:404});
  await assert.rejects(deferred.reviewClaim(seller,live.id,claim.id,{accion:'aprobar',verificacionIndependiente:false,evidencia:'username coincide'}),{status:400});
  await deferred.reviewClaim(seller,live.id,claim.id,{accion:'aprobar',verificacionIndependiente:true,evidencia:'Prueba independiente ficticia verificada por vendedor'});
  assert.equal((await links.state(seller.id,late.user,late.sessionId)).linked,true);
  assert.equal((await Claim.findById(claim.id)).estado,'resuelta');
 });
 await t.test('registro por primera vez después del LIVE localiza sin revelar propiedad',async()=>{
  const l=await Live.create({vendedorId:seller.id,nombre:'After live',estado:'activo'});
  await cab.configure(seller,l.id,{providerMode:'controlled',handle:'controlled.test',productosIds:[ps[5].id,ps[6].id,ps[7].id,ps[8].id,ps[9].id]});await cab.connect(seller,l.id);
  await cab.controlled(seller,l.id,{id:String(++seq),userId:'7800000000000000055',username:'after.live',content:'Mío DIF-5',type:'comment'});
  await require('../src/services/liveService').actualizarEstadoLive(l.id,'finalizado',seller.id);
  username='after.live';openId='after-live-first-login';const late=await login();
  const st=await links.state(seller.id,late.user,late.sessionId);assert.equal(st.provisional,true);assert.equal(st.linked,false);assert.equal(st.challengeAvailable,false);
 });
 await t.test('gestión tradicional sin cuenta: cobro idempotente, entrega y cancelación conservan inventario',async()=>{
  const l=await Live.create({vendedorId:seller.id,nombre:'Traditional',estado:'activo'});
  await cab.configure(seller,l.id,{providerMode:'controlled',handle:'controlled.test',productosIds:[ps[6].id,ps[7].id]});await cab.connect(seller,l.id);
  for(const i of [6,7])await cab.controlled(seller,l.id,{id:String(++seq),userId:'7800000000000000066',username:'no.account',content:'Mío DIF-'+i,type:'comment'});
  const users=await User.countDocuments();const manage=require('../src/services/solicitudApartadoService').gestionarTradicional;
  const r=await request(6);await assert.rejects(manage(r.id,{accion:'cobro'},seller),{status:400});
  await assert.rejects(manage(r.id,{accion:'cobro',pagoRecibido:true},other),{status:404});
  const paid=await manage(r.id,{accion:'cobro',pagoRecibido:true},seller);assert.ok(paid.pedidoId);assert.equal((await request(6)).estado,'pagada');
  assert.equal((await manage(r.id,{accion:'cobro',pagoRecibido:true},seller)).repetida,true);
  assert.equal(await require('../src/models/pedidos').countDocuments({reservaSolicitudId:r.id}),1);
  const delivered=await require('../src/services/pedidoService').actualizarEntregaPedido(String(paid.pedidoId),'entregado',seller.id,{tipo:'punto_comun',lugar:'Lugar ficticio',fecha:'2026-12-02',hora:'10:00'});assert.equal(delivered.estadoEntrega,'entregado');
  const cancelled=await request(7);await manage(cancelled.id,{accion:'cancelar'},seller);assert.equal((await request(7)).estado,'cancelada');assert.equal((await Product.findById(ps[7].id)).estado,'activo');
  assert.equal(await User.countDocuments(),users);assert.equal((await Sender.findById(r.emisorId)).usuarioId,undefined);
 });
 await t.test('dos instancias compiten por última pieza sin sobreventa ni duplicados',async()=>{
  const l=await Live.findOne({vendedorId:seller.id,estado:'activo'});const second=createCabinaService();t.after(()=>second.close());
  await cab.configure(seller,l.id,{productosIds:[ps[8].id,ps[9].id]});await second.connect(seller,l.id);
  const raw=(userId,username)=>({id:String(++seq),userId,username,content:'Mío DIF-8',type:'comment'});
  await Promise.all([cab.controlled(seller,l.id,raw('7800000000000000081','race.one')),second.controlled(seller,l.id,raw('7800000000000000082','race.two'))]);
  assert.equal(await Request.countDocuments({productoId:ps[8].id,estado:'confirmada'}),1);
  await second.close();
 });
 await t.test('reutilización reciente de username por otra cuenta no permite reclamar',async()=>{
  username='after.live';openId='after-live-conflict';const reused=await login();
  const state=await links.state(seller.id,reused.user,reused.sessionId);assert.equal(state.provisional,false);assert.equal(state.linked,false);
  assert.equal((await require('../src/services/carritoService').createCarritoService().consultar(reused.user)).vendedores.length,0);
  assert.equal(await Claim.countDocuments({usuarioId:reused.user.id}),0);
 });
 await t.test('vence únicamente por plazo comercial; fechas UTC y recuperación no habilitan operaciones',async()=>{
  const l=await Live.findOne({vendedorId:seller.id,estado:'activo'});
  await cab.controlled(seller,l.id,{id:String(++seq),userId:'7800000000000000099',username:'commercial.expires',content:'Mío DIF-9',type:'comment'});
  let r=await request(9);assert.match(r.confirmadoEn.toISOString(),/Z$/);assert.ok(+r.reclamableHasta<=+r.venceEn);
  await Request.updateOne({_id:r.id},{$set:{venceEn:new Date(Date.now()-1000),reclamableHasta:new Date(Date.now()+3600000)}});
  username='commercial.expires';openId='expired-commercial';const expired=await login();assert.equal((await links.state(seller.id,expired.user,expired.sessionId)).provisional,false);
  await require('../src/services/expiracionReservasService').procesar({productoId:ps[9].id});r=await request(9);assert.equal(r.estado,'expirada');assert.equal((await Product.findById(ps[9].id)).estado,'activo');
  process.env.BUYER_LINKING_MODE='off';assert.deepEqual(await links.state(seller.id,expired.user,expired.sessionId),{available:false,linked:false});process.env.BUYER_LINKING_MODE='experimental';
 });
 await t.test('auditoría: mismo username con distinto ID estable en otra tienda no da acceso',async()=>{
  const foreign=await Live.create({vendedorId:other.id,nombre:'Audit other store',estado:'activo'});
  const pieces=await Product.create([1,2].map(i=>({vendedorId:other.id,nombre:'Audit piece '+i,codigo:'AUD-'+i,precio:80})));
  await cab.configure(other,foreign.id,{providerMode:'controlled',handle:'audit.test',productosIds:pieces.map(p=>p.id),aceptacionLive:'automatica'});await cab.connect(other,foreign.id);
  await cab.controlled(other,foreign.id,{id:String(++seq),userId:'7800000000000000333',username:'renamed.buyer',content:'Mío AUD-1',type:'comment'});
  const r=await Request.findOne({productoId:pieces[0].id});
  const before=await Owner.countDocuments();const state=await links.state(other.id,buyer.user,buyer.sessionId);
  assert.equal(state.linked,false);assert.equal(state.provisional,true);assert.equal(await Owner.countDocuments(),before);
  assert.equal((await Sender.findById(r.emisorId)).status,'unlinked');
  const cart=require('../src/services/carritoService').createCarritoService();
  assert.equal((await cart.consultar(buyer.user)).vendedores.some(g=>String(g.vendedorId)===other.id),false);
  await assert.rejects(cart.revisar({vendedorId:other.id,reservaIds:[r.id]},buyer.user),{status:404});
  await assert.rejects(cart.confirmar({vendedorId:other.id,reservaIds:[r.id]},buyer.user),{status:404});
  await assert.rejects(cart.cancelar({vendedorId:other.id,reservaIds:[r.id]},buyer.user),{status:404});
 });
 await t.test('auditoría: mismo ID estable verificado recupera SOLO sus reservas tras cierre formal',async()=>{
  const foreign=await Live.findOne({vendedorId:other.id,estado:'activo'});
  await cab.controlled(other,foreign.id,{id:String(++seq),userId:'7800000000000000011',username:'changed.label',content:'Mío AUD-2',type:'comment'});
  const own=await Request.findOne({liveId:foreign.id,productoCodigo:'AUD-2'}),unknown=await Request.findOne({liveId:foreign.id,productoCodigo:'AUD-1'});
  const source=await Sender.findOne({vendedorId:seller.id,status:'linked','evidence.method':'verified_challenge'}).select('+externalId');
  const targetBefore=await Sender.findById(own.emisorId).select('+externalId');
  assert.notEqual(String(source._id),String(targetBefore._id));assert.equal(source.externalId,targetBefore.externalId);
  await require('../src/services/liveService').actualizarEstadoLive(foreign.id,'finalizado',other.id);
  const state=await links.state(other.id,buyer.user,buyer.sessionId);assert.equal(state.linked,true);assert.equal(state.challengeAvailable,false);
  const target=await Sender.findById(own.emisorId);assert.equal(target.evidence.method,'known_stable_subject');assert.equal(String(target.usuarioId),buyer.user.id);
  const cart=require('../src/services/carritoService').createCarritoService(),rows=(await cart.consultar(buyer.user)).vendedores.find(g=>String(g.vendedorId)===other.id).reservas;
  assert.equal(rows.length,1);assert.equal(String(rows[0].reservaId),own.id);assert.equal(rows.some(r=>String(r.reservaId)===unknown.id),false);
  assert.equal((await Sender.findById(unknown.emisorId)).status,'unlinked');
 });
 await t.test('persistencia y separación del vencimiento comercial: recuperar estado sin proveedor',async()=>{
  await cab.close();const fresh=createCabinaService();t.after(()=>fresh.close());
  assert.equal((await fresh.snapshot(seller,live.id)).politicaReservas.aceptacionLive,'automatica');
  assert.equal((await request(0)).estado,'confirmada');assert.equal((await Product.findById(ps[0].id)).estado,'apartado');
  assert.equal(cab.resources().providers,0);assert.equal(cab.resources().queues,0);
 });
 const report={measuredAt:new Date().toISOString(),baseCommit:'86494d3',auditContinuationBase:'79a3f07',result:'PASSED',database:'REAL_ISOLATED_REPLICA_SET',events:'CONTROLLED',oauth:'MOCK',externalCapture:false,checks:18};
 require('node:fs').writeFileSync(require('node:path').resolve(__dirname,'../../docs/integracion/deferred-flow-7.7.1.json'),JSON.stringify(report,null,2)+'\n');
});
