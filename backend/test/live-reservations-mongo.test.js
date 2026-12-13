const {test}=require('node:test');
const assert=require('node:assert/strict');
const mongoose=require('mongoose');
const {EventEmitter}=require('node:events');
const settings=require('../src/config/liveObservationConfig');
const {normalizeTikTok}=require('../src/live/tiktokProvider');
const uri=process.env.MIO_MONGO_PRUEBAS_URI;
test('LIVE beta: captura normalizada, reservas transaccionales y recuperación con prueba del sujeto',{skip:!uri},async t=>{
  assert.match(uri,/^mongodb:\/\/127\.0\.0\.1:27182\/mio_pruebas_\w+\?replicaSet=mioPruebas$/);
  await mongoose.connect(uri.replace('?replicaSet','_livebeta?replicaSet'),{autoIndex:false});
  t.after(()=>mongoose.disconnect());
  Object.assign(process.env,{NODE_ENV:'production',LIVE_CAPTURE_MODE:'off',LIVE_PURCHASE_DETECTION_ENABLED:'false',
    BUYER_LINKING_MODE:'off',BUYER_CART_ENABLED:'false',LIVE_CATALOG_POLICY_ENABLED:'false',COMMERCE_ENABLED:'false'});
  // Only the deployment/DB boundary is replaced. Business and identity transactions are real.
  t.mock.method(settings,'reservationsReady',()=>true);
  t.mock.method(require('../src/config/renderBetaConfig'),'accountAllowed',()=>true);
  for(const file of require('fs').readdirSync(require('path').join(__dirname,'../src/models')).filter(f=>f.endsWith('.js'))){
    const m=require('../src/models/'+file);await m.createCollection();await m.createIndexes();
  }
  const User=require('../src/models/users'),Live=require('../src/models/lives'),Product=require('../src/models/productos');
  const Request=require('../src/models/solicitudApartado'),Sender=require('../src/models/emisorExterno');
  const Identity=require('../src/models/identidadExterna'),Session=require('../src/models/sesion');
  const users=await User.create(['vendedor','cliente','cliente'].map((rol,i)=>({rol,nombre:'Fixture '+i,email:'livebeta'+i+'@example.invalid',password:'fixture',emailVerifiedAt:new Date()})));
  const [seller,buyer,other]=users;
  const actor={_id:seller._id,rol:'vendedor',liveSessionId:new mongoose.Types.ObjectId().toString()};
  await require('../src/models/perfilVendedor').create({vendedorId:seller._id,nombrePublico:'',aceptacionLive:'automatica'});
  let live=await Live.create({vendedorId:seller._id,nombre:'Fixture',estado:'activo'});
  const ps=await Product.create(['P001','P002','P003','P004'].map(codigo=>({vendedorId:seller._id,nombre:codigo,codigo,precio:100})));
  class CapturedConnection extends EventEmitter{
    constructor(context){super();Object.assign(this,context);this.generation=0;this.roomId='90001';this.state='disconnected';}
    async start(){this.state='connected';this.generation++;}
    async stop(){this.state='disconnected';this.generation++;}
    status(){return {provider:'tiktok',state:this.state,retries:0};}
  }
  let connection;
  const service=require('../src/live/cabinaService').createCabinaService({observationOnly:true,externalAccess:()=>true,
    resolveIdentity:async u=>{assert.equal(String(u._id),seller.id);return {handle:'seller.fixture',identityId:'fixture',identityRevision:1};},
    createProvider:context=>(connection=new CapturedConnection(context))});
  t.after(()=>service.close());
  const emit=async(id,subject,content,username='same.name')=>{
    connection.emit('event',normalizeTikTok('comment',{msgId:id,user:{id:subject,uniqueId:username},content},
      {roomId:connection.roomId,vendedorId:seller.id,liveId:live.id,generation:String(connection.generation)}));
    await service.drain(actor,live.id);
  };
  await t.test('configuración propia, catálogo y permisos; flags experimentales apagados',async()=>{
    await service.configure(actor,live.id,{productosIds:ps.map(p=>p.id),codigoSolo:true});
    await assert.rejects(service.configure(actor,live.id,{handle:'foreign'}),{status:400});
    await assert.rejects(service.configure(actor,live.id,{providerMode:'simulated'}),{status:400});
    await assert.rejects(service.connect(actor,live.id,{consentimiento:false}),{status:403});
    await service.connect(actor,live.id,{consentimiento:true});
    const state=await service.snapshot(actor,live.id);assert.equal(state.reservationsEnabled,true);assert.equal(state.source,'TIKTOK_LIVE');
    await assert.rejects(service.simulate(actor,live.id,{content:'P001'}),{status:409});
  });
  await t.test('perfil sin nombre público: código solo reserva con actor mínimo y nombre persistido',async()=>{
    let validationFields=[];
    const originalCreate=Request.create;
    const probe=t.mock.method(Request,'create',async function(...args){
      try{return await originalCreate.apply(this,args);}catch(error){validationFields=Object.keys(error.errors||{});throw error;}
    });
    await emit('1001','7001','P001');probe.mock.restore();
    const r=await Request.findOne({productoId:ps[0]._id});
    assert.ok(r,'No se creó reserva; campos de validación: '+validationFields.join(','));
    assert.equal(r.tiendaNombre,seller.nombre);
    await require('../src/models/perfilVendedor').updateOne({vendedorId:seller._id},{$set:{nombrePublico:'Fixture'}});
    assert.equal(r.estado,'confirmada');assert.equal(r.aceptacionModo,'automatica');
    await assert.rejects(require('../src/services/comercioPolicy').reservation(r),{status:503});
    assert.equal(r.compradorId,undefined);assert.equal(r.commercialVersion,settings.VERSION);assert.equal(await User.countDocuments(),3);
    const p=await Product.findById(ps[0]._id);assert.equal(p.estado,'apartado');assert.equal(String(p.reservaSolicitudId),r.id);
    const s=await service.snapshot(actor,live.id);assert.equal(s.stats.reservas,1);assert.equal(s.solicitudes[0].estado,'confirmada');
    assert.equal(JSON.stringify(s).includes('externalId'),false);
  });
  await t.test('replay, reconexión, nuevo msgId y competencia por última pieza',async()=>{
    await emit('1001','7001','P001');await emit('1002','7001','P001');
    await service.disconnect(actor,live.id);await service.connect(actor,live.id,{consentimiento:true});await emit('1001','7001','P001');
    assert.equal(await Request.countDocuments({productoId:ps[0]._id}),1);
    await Promise.all([emit('1003','7002','P002'),emit('1004','7003','P002')]);
    assert.equal(await Request.countDocuments({productoId:ps[1]._id,estado:'confirmada'}),1);
    assert.equal((await Request.findOne({productoId:ps[1]._id})).tiendaNombre,'Fixture');
    assert.equal((await service.snapshot(actor,live.id)).stats.reservas,2);
    await emit('1005','7001','¿P003?');await emit('1006','7001','No quiero P003');await emit('1007','7001','P003 P004');
    assert.equal(await Request.countDocuments({productoId:ps[2]._id}),0);
  });
  await t.test('fallo comercial revierte solicitud/stock y conserva comentario; mismo evento reintentable',async()=>{
    const repository=require('../src/repositories/solicitudApartadoRepository');
    const mocked=t.mock.method(repository,'guardarConfirmacion',async()=>{throw new Error('fixture rollback');});
    await emit('1008','7004','P003');mocked.mock.restore();
    assert.equal(await Request.countDocuments({productoId:ps[2]._id}),0);assert.equal((await Product.findById(ps[2]._id)).estado,'activo');
    const captured=(await service.snapshot(actor,live.id)).comments.find(c=>c.id.endsWith(':1008'));assert.equal(captured.tipo,'error');
    await emit('1008','7004','P003');assert.equal(await Request.countDocuments({productoId:ps[2]._id,estado:'confirmada'}),1);
  });
  await t.test('modo manual conserva decisión explícita y no cambia reservas anteriores',async()=>{
    await service.configure(actor,live.id,{aceptacionLive:'manual'});await emit('1009','7005','P004');
    const r=await Request.findOne({productoId:ps[3]._id});assert.equal(r.estado,'pendiente');
    assert.equal((await Product.findById(ps[3]._id)).estado,'activo');
    await service.decide(actor,live.id,r.id,'confirmar');assert.equal((await Request.findById(r._id)).estado,'confirmada');
    assert.equal((await Request.findOne({productoId:ps[0]._id})).aceptacionModo,'automatica');
  });
  let login,identity,link,code;
  await t.test('OAuth básico sin username: no concede titularidad; desafío sin IDs suministrados',async()=>{
    identity=await Identity.create({usuarioId:buyer._id,proveedor:'tiktok',namespace:'fixture-app',openId:'fixture-open',status:'verified',verificationMethod:'provider_verified',linkedAt:new Date(),verifiedAt:new Date()});
    login=await Session.create({usuarioId:buyer._id,externalIdentityId:identity._id,identityRevision:identity.revision,expiresAt:new Date(Date.now()+600000)});
    link=require('../src/services/buyerLiveLinkService').createBuyerLiveLinkService({context:service.linkingContext,enabled:()=>true});
    const state=await link.state(seller.id,buyer,login.id);assert.equal(state.linked,false);assert.equal(state.challengeAvailable,true);
    const cart=require('../src/services/carritoService').createCarritoService();assert.equal((await cart.consultar(buyer)).vendedores.length,0);
    await assert.rejects(link.issue(seller.id,buyer,login.id,{username:'same.name'}),{status:400});
    code=(await link.issue(seller.id,buyer,login.id,{})).code;assert.match(code,/^MIO-[a-f0-9]{32}$/);
  });
  await t.test('prueba recibida del sujeto enlaza solo sus reservas; username idéntico no une compradores',async()=>{
    await emit('1010','7001',code);
    const sender=await Sender.findOne({liveId:live._id,usuarioId:buyer._id});assert.ok(sender);assert.equal(sender.evidence.method,'verified_challenge');
    const cart=require('../src/services/carritoService').createCarritoService();
    const groups=(await cart.consultar(buyer)).vendedores;assert.equal(groups.length,1);assert.equal(groups[0].reservas.length,1);assert.equal(groups[0].reservas[0].codigo,'P001');
    assert.equal((await cart.consultar(other)).vendedores.length,0);
    await emit('1011','7002',code);assert.equal(await Sender.countDocuments({usuarioId:buyer._id}),1);
    await assert.rejects(cart.confirmar({vendedorId:seller.id,reservaIds:groups[0].reservas.map(r=>String(r.reservaId))},buyer),{status:503});
  });
  await t.test('logout invalida desafío sin transferir reserva',async()=>{
    const own=await Identity.create({usuarioId:other._id,proveedor:'tiktok',namespace:'fixture-app',openId:'other-open',status:'verified',verificationMethod:'provider_verified',linkedAt:new Date(),verifiedAt:new Date()});
    const s=await Session.create({usuarioId:other._id,externalIdentityId:own._id,identityRevision:own.revision,expiresAt:new Date(Date.now()+600000)});
    const challenge=await link.issue(seller.id,other,s.id,{});await Session.deleteOne({_id:s._id});await emit('1012','7002',challenge.code);
    assert.equal(await Sender.countDocuments({usuarioId:other._id}),0);
  });
  await t.test('recuperación inicial después del cierre usa el mismo sujeto en otra sala; códigos vencidos no vinculan',async()=>{
    const pending=await Request.findOne({productoId:ps[1]._id});
    const subject=(await Sender.findById(pending.emisorId).select('+externalId')).externalId;
    await service.disconnect(actor,live.id);await Live.updateOne({_id:live._id},{$set:{estado:'finalizado'}});
    live=await Live.create({vendedorId:seller._id,nombre:'Siguiente LIVE',estado:'activo'});
    await service.connect(actor,live.id,{consentimiento:true});
    const own=await Identity.findOne({usuarioId:other._id});
    const s=await Session.create({usuarioId:other._id,externalIdentityId:own._id,identityRevision:own.revision,expiresAt:new Date(Date.now()+600000)});
    const expired=await link.issue(seller.id,other,s.id,{});
    await require('../src/models/desafioIdentidad').updateOne({_id:expired.id},{$set:{expiresAt:new Date(Date.now()-1000)}});
    await emit('1020',subject,expired.code);assert.equal(await Sender.countDocuments({usuarioId:other._id}),0);
    const challenge=await link.issue(seller.id,other,s.id,{});await emit('1021',subject,challenge.code,'changed.name');
    const groups=(await require('../src/services/carritoService').createCarritoService().consultar(other)).vendedores;
    assert.equal(groups[0].reservas[0].codigo,'P002');
  });
  await t.test('plazo de reclamación no libera stock; vencimiento comercial sí',async()=>{
    const r=await Request.findOne({productoId:ps[2]._id});
    await Request.updateOne({_id:r._id},{$set:{reclamableHasta:new Date(Date.now()-1000)}});
    await require('../src/services/expiracionReservasService').procesar({productoId:ps[2]._id});
    assert.equal((await Product.findById(ps[2]._id)).estado,'apartado');
    await Request.updateOne({_id:r._id},{$set:{venceEn:new Date(Date.now()-1000)}});
    await require('../src/services/expiracionReservasService').procesar({productoId:ps[2]._id});
    assert.equal((await Product.findById(ps[2]._id)).estado,'activo');assert.equal((await Request.findById(r._id)).estado,'expirada');
  });
  await t.test('flag apagado conserva captura y reservas existentes',async()=>{
    const count=await Request.countDocuments();t.mock.method(settings,'reservationsReady',()=>false);await emit('1013','7004','P003');
    assert.equal(await Request.countDocuments(),count);assert.equal((await service.snapshot(actor,live.id)).connection.state,'connected');
  });
});
