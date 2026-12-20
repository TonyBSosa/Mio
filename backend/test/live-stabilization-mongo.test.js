const {test}=require('node:test');
const assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const mongoose=require('mongoose');
const settings=require('../src/config/liveObservationConfig');
const {normalizeTikTok}=require('../src/live/tiktokProvider');
const uri=process.env.MIO_MONGO_PRUEBAS_URI;
test('TK-02: comercio y LIVE, etiquetas neutrales, persistencia, trazas e inventario transaccional',{skip:!uri},async t=>{
  assert.match(uri,/^mongodb:\/\/127\.0\.0\.1:27182\/mio_pruebas_\w+\?replicaSet=mioPruebas$/);
  await mongoose.connect(uri.replace('?replicaSet','_tk02?replicaSet'),{autoIndex:false});
  t.after(()=>mongoose.disconnect());
  delete process.env.MIO_DEV_PROFILE;
  Object.assign(process.env,{NODE_ENV:'production',COMMERCE_ENABLED:'true',LIVE_CAPTURE_MODE:'off',LIVE_PURCHASE_DETECTION_ENABLED:'false',
    BUYER_CART_ENABLED:'false',BUYER_TIKTOK_LOGIN_ENABLED:'false',BUYER_LINKING_MODE:'off',LIVE_CATALOG_POLICY_ENABLED:'false'});
  t.mock.method(settings,'reservationsReady',()=>true);
  t.mock.method(require('../src/config/renderBetaConfig'),'accountAllowed',()=>true);
  const commerce=require('../src/services/comercioPolicy');assert.equal(commerce.enabled(),true);
  for(const file of require('fs').readdirSync(require('path').join(__dirname,'../src/models')).filter(f=>f.endsWith('.js'))){
    const model=require('../src/models/'+file);await model.createCollection();await model.createIndexes();
  }
  const User=require('../src/models/users'),Live=require('../src/models/lives'),Product=require('../src/models/productos');
  const Request=require('../src/models/solicitudApartado'),Sender=require('../src/models/emisorExterno'),Observation=require('../src/models/observacionLive');
  const Profile=require('../src/models/perfilVendedor'),Session=require('../src/models/sesion'),Identity=require('../src/models/identidadExterna');
  const [seller,buyer,other]=await User.create(['vendedor','cliente','cliente'].map((rol,i)=>({rol,nombre:'Fixture '+i,
    email:'tk02-'+i+'@example.invalid',password:'fixture',emailVerifiedAt:new Date()})));
  const actor={_id:seller._id,rol:'vendedor',liveSessionId:new mongoose.Types.ObjectId().toString()};
  await Profile.create({vendedorId:seller._id,nombrePublico:'',aceptacionLive:'automatica'});
  const live=await Live.create({vendedorId:seller._id,nombre:'TK-02 ficticio',estado:'activo'});
  const codes=['AUTO','NEUTRAL','CONFIG','RACE','ROLLBACK','EXPIRY','LOCAL'];
  const products=Object.fromEntries(await Promise.all(codes.map(async name=>[name,await Product.create({vendedorId:seller._id,nombre:'Fixture '+name,codigo:'TK-'+name,precio:100})])));
  const traces=[];
  for(const method of ['log','error'])t.mock.method(console,method,line=>{
    const entry=JSON.parse(line);if(entry.event==='live_processing')traces.push(entry);
  });
  let sequence=10000;
  function fixture(){
    let connection;
    class CapturedConnection extends EventEmitter{
      constructor(context){super();Object.assign(this,context);this.roomId='90001';this.generation=0;this.state='disconnected';}
      async start(){this.state='connected';this.generation++;}async stop(){this.state='disconnected';this.generation++;}
      status(){return {provider:'tiktok',state:this.state,retries:0};}
    }
    const service=require('../src/live/cabinaService').createCabinaService({observationOnly:true,externalAccess:()=>true,
      resolveIdentity:async()=>({handle:'fixture',identityId:'fixture',identityRevision:1}),
      createProvider:context=>(connection=new CapturedConnection(context))});
    t.after(()=>service.close());
    return {service,async emit(content,subject='7001',username='fixture.user',id=String(++sequence)){
      const event=normalizeTikTok('comment',{msgId:id,user:{id:subject,...(username===null?{}:{uniqueId:username})},content},
        {roomId:connection.roomId,vendedorId:seller.id,liveId:live.id,generation:String(connection.generation)});
      connection.emit('event',event);await service.drain(actor,live.id);return event;
    }};
  }
  let current=fixture();
  await current.service.configure(actor,live.id,{productosIds:Object.values(products).map(p=>p.id),codigoSolo:true,captura:true,aceptacionLive:'automatica'});
  await current.service.connect(actor,live.id,{consentimiento:true});
  const requestFor=name=>Request.findOne({productoId:products[name]._id});
  const assertReserved=async(name)=>{
    const r=await requestFor(name),p=await Product.findById(products[name]._id);
    assert.equal(r.estado,'confirmada');assert.equal(r.esPrueba,true);assert.equal(r.commercialVersion,settings.VERSION);
    assert.equal(settings.managed(r),true);assert.equal(commerce.managed(r),false);
    assert.equal(p.estado,'apartado');assert.equal(String(p.reservaSolicitudId),r.id);return r;
  };
  await t.test('automática con comercio habilitado conserva alcance LIVE y confirma solo después del commit',async()=>{
    const event=await current.emit(products.AUTO.codigo);await assertReserved('AUTO');
    const state=await current.service.snapshot(actor,live.id),row=state.comments.find(c=>c.id===event.id);
    const steps=traces.filter(l=>l.requestId===row.processingTraceId);
    for(const phase of ['live_received','live_normalized','live_context','live_detection','live_inventory','live_request','live_reservation','live_commit'])
      assert.ok(steps.some(l=>l.etapa===phase),phase);
    assert.equal(steps.at(-1).etapa,'live_commit');assert.equal(steps.at(-1).resultado,'confirmed');
    assert.equal(steps.filter(l=>l.resultado==='confirmed').length,1);
    assert.equal(state.stats.reservas,1);assert.equal(state.catalogo.find(p=>String(p._id)===products.AUTO.id).disponible,false);
  });
  await t.test('dos sujetos sin username tienen etiqueta neutral, sin cuentas ni propiedad inferida',async()=>{
    await current.emit(products.NEUTRAL.codigo,'7002',null);
    const r=await assertReserved('NEUTRAL');assert.equal(r.compradorNombre,'Comprador de LIVE');assert.equal(r.usernameObservado,'');assert.equal(r.compradorId,undefined);
    const sender=await Sender.findById(r.emisorId).select('+externalId');assert.equal(sender.externalId,'7002');
    assert.equal(sender.usernameObserved,'');assert.equal(sender.status,'unlinked');assert.equal(sender.usuarioId,undefined);
    await current.emit(products.NEUTRAL.codigo,'7003','');assert.equal(await Request.countDocuments({productoId:products.NEUTRAL._id}),1);
    assert.equal(await User.countDocuments(),3);assert.equal((await require('../src/services/carritoService').createCarritoService().consultar(buyer)).vendedores.length,0);
  });
  await t.test('OAuth y desafío recuperan la reserva sin username solo para el sujeto estable acreditado',async()=>{
    const identity=await Identity.create({usuarioId:buyer._id,proveedor:'tiktok',namespace:'fixture-app',openId:'fixture-open',status:'verified',
      verificationMethod:'provider_verified',linkedAt:new Date(),verifiedAt:new Date()});
    const login=await Session.create({usuarioId:buyer._id,externalIdentityId:identity._id,identityRevision:identity.revision,expiresAt:new Date(Date.now()+600000)});
    const link=require('../src/services/buyerLiveLinkService').createBuyerLiveLinkService({context:current.service.linkingContext,enabled:()=>true});
    const challenge=await link.issue(seller.id,buyer,login.id,{});await current.emit(challenge.code,'7002',null);
    const cart=require('../src/services/carritoService').createCarritoService();const groups=(await cart.consultar(buyer)).vendedores;
    assert.equal(groups[0].reservas.length,1);assert.equal(groups[0].reservas[0].codigo,products.NEUTRAL.codigo);
    assert.equal((await cart.consultar(other)).vendedores.length,0);
    await current.emit(challenge.code,'7003',null);assert.equal(await Sender.countDocuments({usuarioId:buyer._id}),1);
  });
  await t.test('selección, captura, código solo y aceptación persisten al recrear el servicio',async()=>{
    await current.service.configure(actor,live.id,{productosIds:[],captura:false,codigoSolo:false,aceptacionLive:'manual',reclamacionHoras:48});
    await current.service.close();current=fixture();await current.service.connect(actor,live.id,{consentimiento:true});
    let state=await current.service.snapshot(actor,live.id);
    assert.deepEqual(state.config.productosIds,[]);assert.equal(state.config.captura,false);assert.equal(state.config.codigoSolo,false);
    assert.equal(state.politicaReservas.aceptacionLive,'manual');assert.equal(state.politicaReservas.reclamacionHoras,48);
    await current.emit(products.CONFIG.codigo);assert.equal(await requestFor('CONFIG'),null);
    await current.service.configure(actor,live.id,{captura:true});await current.emit(products.CONFIG.codigo);assert.equal(await requestFor('CONFIG'),null);
    await current.service.configure(actor,live.id,{productosIds:[products.CONFIG.id]});await current.emit(products.CONFIG.codigo);
    assert.equal(await requestFor('CONFIG'),null);state=await current.service.snapshot(actor,live.id);assert.equal(state.comments.at(-1).tipo,'ambigua');
    await current.service.configure(actor,live.id,{codigoSolo:true});await current.emit(products.CONFIG.codigo);
    const r=await requestFor('CONFIG');assert.equal(r.estado,'pendiente');assert.equal((await Product.findById(products.CONFIG._id)).estado,'activo');
    await current.service.decide(actor,live.id,r.id,'confirmar');assert.equal((await assertReserved('CONFIG')).aceptacionModo,'manual');
    await current.service.configure(actor,live.id,{productosIds:Object.values(products).map(p=>p.id),aceptacionLive:'automatica'});
  });
  await t.test('dos instancias compiten por la última pieza sin compartir cola ni sobreventa',async()=>{
    const second=fixture();await second.service.connect(actor,live.id,{consentimiento:true});
    await Promise.all([current.emit(products.RACE.codigo,'7010'),second.emit(products.RACE.codigo,'7011')]);
    assert.equal(await Request.countDocuments({productoId:products.RACE._id,estado:'confirmada'}),1);
    const r=await assertReserved('RACE');const audit=await require('../src/models/auditoriaComercial').countDocuments({entidadId:r._id,tipo:'reserva_aceptada'});
    assert.equal(audit,1);await second.service.close();
  });
  await t.test('rollback informa la etapa, conserva stock y permite reintento sin duplicar',async()=>{
    const repository=require('../src/repositories/solicitudApartadoRepository');
    const original=t.mock.method(repository,'guardarConfirmacion',async()=>{throw new Error('PRIVATE_PASSWORD fixture rollback');});
    const event=await current.emit(products.ROLLBACK.codigo,'7020');original.mock.restore();
    assert.equal(await requestFor('ROLLBACK'),null);assert.equal((await Product.findById(products.ROLLBACK._id)).estado,'activo');
    assert.equal(await Observation.countDocuments({productoId:products.ROLLBACK._id}),0);
    const row=(await current.service.snapshot(actor,live.id)).comments.find(c=>c.id===event.id),steps=traces.filter(l=>l.requestId===row.processingTraceId);
    assert.equal(row.tipo,'error');assert.equal(steps.at(-1).etapa,'live_rollback');assert.equal(steps.at(-1).falloEn,'live_reservation');
    assert.equal(steps.some(l=>l.etapa==='live_commit'),false);
    await current.emit(products.ROLLBACK.codigo,'7020','fixture.user',event.id.split(':')[1]);await assertReserved('ROLLBACK');
    assert.equal(await Request.countDocuments({productoId:products.ROLLBACK._id}),1);assert.doesNotMatch(JSON.stringify(traces),/PRIVATE_PASSWORD|fixture\.user|TK-ROLLBACK|"(externalId|roomId|content|username)"/);
  });
  await t.test('vencimiento LIVE con comercio activo libera solo su referencia; reclamación no libera',async()=>{
    await current.emit(products.EXPIRY.codigo,'7030');const r=await assertReserved('EXPIRY');
    await Request.updateOne({_id:r._id},{$set:{reclamableHasta:new Date(Date.now()-1000)}});
    await require('../src/services/expiracionReservasService').procesar({productoId:r.productoId});
    assert.equal((await Product.findById(r.productoId)).estado,'apartado');
    await Request.updateOne({_id:r._id},{$set:{venceEn:new Date(Date.now()-1000)}});
    await require('../src/services/expiracionReservasService').procesar({productoId:r.productoId});
    assert.equal((await Request.findById(r._id)).estado,'expirada');assert.equal((await Product.findById(r.productoId)).estado,'activo');
    assert.equal((await Product.findById(products.NEUTRAL._id)).estado,'apartado');
  });
  await t.test('reserva convencional conserva local-v1, carrito, precio del servidor y vencimiento',async()=>{
    const r=await Request.create({compradorId:buyer._id,vendedorId:seller._id,productoId:products.LOCAL._id,compradorNombre:buyer.nombre,
      productoNombre:products.LOCAL.nombre,productoCodigo:products.LOCAL.codigo,tiendaNombre:seller.nombre,precioRegistrado:100,
      commercialVersion:'local-v1',esPrueba:false,canalOrigen:'vitrina'});
    const confirmed=await require('../src/services/solicitudApartadoService').confirmarReserva({_id:r._id,vendedorId:seller._id},3);
    assert.equal(confirmed.esPrueba,false);assert.equal(confirmed.commercialVersion,'local-v1');assert.equal(commerce.managed(confirmed),true);
    assert.equal(confirmed.precioConfirmado,100);
    const own=(await require('../src/services/carritoService').createCarritoService().consultar(buyer)).vendedores[0].reservas;
    assert.ok(own.some(x=>String(x.reservaId)===r.id));assert.ok(own.some(x=>x.codigo===products.NEUTRAL.codigo));
    await Request.updateOne({_id:r._id},{$set:{venceEn:new Date(Date.now()-1000)}});
    await require('../src/services/expiracionReservasService').procesar({productoId:r.productoId});
    assert.equal((await Product.findById(r.productoId)).estado,'activo');assert.equal((await Request.findById(r._id)).estado,'expirada');
  });
  await t.test('investigación de clasificación dañada cuenta stock y vencidos sin modificar documentos',async()=>{
    const a=await requestFor('AUTO'),b=await requestFor('ROLLBACK');
    await Request.updateOne({_id:a._id},{$set:{esPrueba:false}});
    await Request.updateOne({_id:b._id},{$set:{esPrueba:false,venceEn:new Date(Date.now()-1000)}});
    await Product.updateOne({_id:a.productoId},{$set:{reservaSolicitudId:new mongoose.Types.ObjectId()}});
    const before=JSON.stringify({requests:await Request.find().sort({_id:1}).lean(),products:await Product.find().sort({_id:1}).lean()});
    const counts=await require('../src/scripts/auditarReservasLive').query(mongoose.connection.db);
    assert.equal(counts.totalLive,6);assert.equal(counts.suspectedMisclassified,2);assert.equal(counts.activeMisclassified,2);
    assert.equal(counts.overdueMisclassified,1);assert.equal(counts.misclassifiedHoldingStock,1);assert.equal(counts.misclassifiedDifferentStockReference,1);
    assert.deepEqual(counts.byStatus,[{estado:'confirmada',count:2}]);
    const after=JSON.stringify({requests:await Request.find().sort({_id:1}).lean(),products:await Product.find().sort({_id:1}).lean()});
    assert.equal(after,before);assert.doesNotMatch(JSON.stringify(counts),/fixture|@|productoId|vendedorId|emisorId/);
  });
});
