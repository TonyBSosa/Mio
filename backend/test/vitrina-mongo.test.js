const { test } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { randomUUID } = require('node:crypto');
const User = require('../src/models/users'), Product = require('../src/models/productos'), Live = require('../src/models/lives');
const Request = require('../src/models/solicitudApartado'), Sender = require('../src/models/emisorExterno');
const Perfil = require('../src/models/perfilVendedor'), Pedido = require('../src/models/pedidos');
const publicCatalog = require('../src/services/catalogoPublicoService').obtenerCatalogo;
const requests = require('../src/services/solicitudApartadoService');
const cart = require('../src/services/carritoService').createCarritoService();
const uri = process.env.MIO_MONGO_PRUEBAS_URI;
test('Vitrina 7.5: políticas públicas, identidad y reservas con Mongo real', { skip: !uri }, async t => {
  assert.match(uri, /^mongodb:\/\/127\.0\.0\.1:27182\/mio_pruebas_\w+\?replicaSet=mioPruebas$/);
  await mongoose.connect(uri.replace('?replicaSet', '_vitrina75?replicaSet'), { autoIndex: false }); t.after(() => mongoose.disconnect());
  Object.assign(process.env, { NODE_ENV: 'test', RESERVAS_PRUEBA_HABILITADAS: 'true', JWT_SECRET: 'fixture-vit-75', APP_URL: 'http://127.0.0.1:4207',
    LIVE_CAPTURE_MODE: 'simulated', LIVE_PURCHASE_DETECTION_ENABLED: 'true', LIVE_CATALOG_POLICY_ENABLED: 'true', BUYER_CART_ENABLED: 'true' });
  for (const m of [User, Product, Live, Request, Sender, Perfil, Pedido, require('../src/models/observacionLive'),
    require('../src/models/confirmacionCompra'), require('../src/models/auditoriaComercial'), require('../src/models/auditoriaIdentidad'),
    require('../src/models/titularEmisor'), require('../src/models/sesion')]) { await m.createCollection(); await m.createIndexes(); }
  const [seller, otherSeller, buyer, otherBuyer] = await User.create(['vendedor','vendedor','cliente','cliente'].map((rol,i)=>({ rol, nombre:`V75 ${i}`, email:`v75-${i}@example.invalid`, password:'fixture', emailVerifiedAt:new Date() })));
  process.env.RESERVAS_PRUEBA_VENDEDORES = `${seller.id},${otherSeller.id}`;
  await Perfil.create([{ vendedorId:seller._id,nombrePublico:'Tienda V75',activo:true,plazoReservaDias:3 },{ vendedorId:otherSeller._id,nombrePublico:'Otra tienda',activo:true }]);
  const [p1,p2,hidden] = await Product.create(['BLUSA-01','VT002','OCULTO-99'].map((codigo,i)=>({ vendedorId:seller._id,codigo,nombre:codigo,precio:i===0?350:650 })));
  const ownOther = await Product.create({ vendedorId:otherSeller._id,codigo:'OTRA-1',nombre:'Otra',precio:20 });
  let live;
  const cab = require('../src/live/cabinaService').createCabinaService(); t.after(()=>cab.close());
  const configure = data => cab.configure(seller,live.id,data);
  const catalog = () => publicCatalog(seller.id);
  await t.test('Exploración HTTP: visitante, comprador y vendedor reciben solo tiendas elegibles y datos públicos', async()=>{
    const explore=require('../src/services/explorarPublicoService');
    const [inactive,privateSeller,pending,deleted,noProfile,blocked,multi]=await User.create([
      {nombre:'PERSONAL INACTIVO',estado:'inactivo'}, {nombre:'PERSONAL PRIVADO'},
      {nombre:'PERSONAL PENDIENTE',emailVerificationRequired:true}, {nombre:'PERSONAL BAJA',deletedAt:new Date()},
      {nombre:'PERSONAL SIN PERFIL'}, {nombre:'PERSONAL BLOQUEADO',estado:'inactivo',adminRestriction:{tipo:'baneado'}},
      {nombre:'PERSONAL MULTI',rol:'cliente',roles:['cliente','vendedor']},
    ].map((x,i)=>({rol:'vendedor',password:'fixture',email:'public-'+i+'@example.invalid',...x})));
    for(const u of [inactive,privateSeller,pending,deleted,blocked,multi]) await Perfil.create({vendedorId:u._id,nombrePublico:u===multi?'Comercio multirrol':'Comercio no elegible',activo:u!==privateSeller});
    await Perfil.updateOne({vendedorId:seller._id},{$set:{nombrePublico:'',mostrarWhatsApp:false,whatsapp:'+50499999999','modalidadesEntrega.local.direccion':'DOMICILIO PRIVADO','modalidadesEntrega.local.activo':false}});
    for(const u of [inactive,privateSeller,pending,deleted,noProfile,blocked]) await Product.create({vendedorId:u._id,nombre:'PIEZA PRIVADA',precio:10});
    for(const u of [privateSeller,noProfile]) await Live.create({vendedorId:u._id,nombre:'EVENTO PRIVADO',estado:'programado'});
    const orphan=new mongoose.Types.ObjectId();await Perfil.create({vendedorId:orphan,nombrePublico:'HUERFANA'});await Product.create({vendedorId:orphan,nombre:'PIEZA HUERFANA',precio:10});
    const server=require('../src/expressApp').listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
    const base='http://127.0.0.1:'+server.address().port+'/api';
    const sessionService=require('../src/services/sessionService');
    const buyerToken=await sessionService.generarToken(buyer), sellerToken=await sessionService.generarToken(seller);
    const call=(url,token)=>fetch(base+url,{headers:token?{Authorization:'Bearer '+token}:{}});
    try{
      for(const token of [undefined,buyerToken,sellerToken]){
        for(const url of ['/public/explorar/vendedores','/public/explorar/eventos','/public/explorar/buscar?texto=Comercio']){
          const r=await call(url,token);assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');
          const body=await r.json();assert.doesNotMatch(JSON.stringify(body),/PERSONAL|DOMICILIO|PIEZA PRIVADA|EVENTO PRIVADO|HUERFANA|adminRestriction|emailVerifiedAt|password|roles/);
          const stores=Array.isArray(body)?body:body.vendedores;if(url.includes('vendedores')){assert.ok(stores.some(x=>String(x.vendedorId)===multi.id));assert.equal(stores.find(x=>String(x.vendedorId)===seller.id).nombrePublico,'');}
        }
        const r=await call('/public/catalogo/'+seller.id,token);assert.equal(r.status,200);const body=await r.json();assert.equal(body.perfil.nombrePublico,'');assert.equal(body.perfil.whatsapp,'');assert.equal(body.perfil.modalidadesEntrega.local.direccion,'');
      }
      for(const id of [inactive.id,privateSeller.id,pending.id,deleted.id,blocked.id,String(orphan)]){
        for(const tail of ['', '/qr'])assert.equal((await call('/public/catalogo/'+id+tail)).status,404,id+tail);
      }
      // Compatibilidad: cuenta activa sin perfil solo conserva el enlace directo, con nombre vacío.
      const r=await call('/public/catalogo/'+noProfile.id);assert.equal(r.status,200);assert.equal((await r.json()).perfil.nombrePublico,'');
      assert.equal((await call('/carrito')).status,401);assert.equal((await call('/carrito',buyerToken)).status,200);assert.equal((await call('/carrito',sellerToken)).status,403);
      assert.equal((await call('/perfil-vendedor/me',buyerToken)).status,403);
    } finally {
      await new Promise(r=>server.close(r));
      await Perfil.updateOne({vendedorId:seller._id},{$set:{nombrePublico:'Tienda V75',mostrarWhatsApp:true}});
    }
    assert.equal((await explore.listarEventos()).some(e=>String(e.vendedorId)===privateSeller.id),false);
  });
  await t.test('sin LIVE conserva vendedor convencional, catálogo y enlaces canónicos',async()=>{
    const s=await catalog(); assert.equal(s.productos.length,3);assert.equal(s.operacionLive,null);assert.equal(s.urlCanonica,`http://127.0.0.1:4207/catalogo/${seller.id}`);
    assert.equal((await publicCatalog(otherSeller.id)).productos.length,1);
    live=await Live.create({vendedorId:seller._id,nombre:'SIMULADO',estado:'activo'});
    await configure({productosIds:[p1.id,p2.id],destacadoId:p1.id});
  });
  await t.test('completo filtra por habilitación y no expone contexto privado',async()=>{
    const s=await catalog();assert.equal(s.productos.length,2);assert.equal(s.operacionLive.destacado.codigo,'BLUSA-01');
    assert.equal(JSON.stringify(s).includes(hidden.id),false);assert.equal(JSON.stringify(s).includes('productosIds'),false);assert.equal(JSON.stringify(s).includes('revision'),false);
    assert.equal(s.lives[0].cabina,undefined);
  });
  await t.test('progresivo conserva presentados anteriores y cambia el destacado',async()=>{
    await configure({catalogo:'progresivo'});assert.deepEqual((await catalog()).productos.map(p=>p.codigo),['BLUSA-01']);
    await configure({destacadoId:p2.id});const s=await catalog();assert.equal(s.productos.length,2);assert.equal(s.operacionLive.destacado.codigo,'VT002');
    assert.equal(s.productos.find(p=>p.codigo==='BLUSA-01').presentado,true);assert.equal(s.productos.find(p=>p.codigo==='BLUSA-01').destacado,false);
  });
  await t.test('oculto y solo chat protegen endpoints, incluida pausa; finalizar restaura catálogo',async()=>{
    await configure({catalogo:'oculto'});let s=await catalog();assert.equal(s.productos.length,0);assert.equal(s.operacionLive.destacado,null);assert.equal(JSON.stringify(s).includes(p1.id),false);
    await assert.rejects(requests.crear({productoId:p1.id},buyer),{status:409});
    await configure({catalogo:'completo',canales:'chat'});assert.equal((await catalog()).productos.every(p=>!p.permiteSolicitud),true);
    await Live.updateOne({_id:live._id},{$set:{estado:'pausado'}});await assert.rejects(requests.crear({productoId:p1.id},buyer),{status:409});assert.equal((await catalog()).operacionLive.estado,'pausado');
    await Live.updateOne({_id:live._id},{$set:{estado:'finalizado'}});s=await catalog();assert.equal(s.operacionLive,null);assert.equal(s.productos.length,3);
    live=await Live.create({vendedorId:seller._id,nombre:'SIMULADO compras',estado:'activo'});await configure({productosIds:[p1.id,p2.id],destacadoId:p1.id,canales:'chat_vitrina'});
  });
  await t.test('HTTP directo preserva productos ocultos durante LIVE incluso para comprador y vendedor',async()=>{
    const server=require('../src/expressApp').listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
    const base='http://127.0.0.1:'+server.address().port+'/api/public/catalogo/'+seller.id;
    const tokens=[null,await require('../src/services/sessionService').generarToken(buyer),await require('../src/services/sessionService').generarToken(seller)];
    try{
      await configure({catalogo:'oculto'});
      for(const token of tokens){const r=await fetch(base,{headers:token?{Authorization:'Bearer '+token}:{}});assert.equal(r.status,200);const body=await r.json();assert.deepEqual(body.productos,[]);assert.equal(body.operacionLive.destacado,null);assert.doesNotMatch(JSON.stringify(body),new RegExp([p1.id,p2.id,hidden.id,'productosIds','roomId','cabina'].join('|')));}
    } finally {await new Promise(r=>server.close(r));await configure({catalogo:'completo'});}
  });
  let first,second;
  await t.test('chat y vitrina usan el mismo inventario; solicitudes sin cuenta protegidas',async()=>{
    await cab.connect(seller,live.id);await cab.simulate(seller,live.id,{type:'comment',username:'ana.demo',content:'Mío BLUSA-01'});
    first=await Request.findOne({productoId:p1._id});await cab.decide(seller,live.id,first.id,'confirmar');
    assert.equal((await catalog()).productos.some(p=>p.codigo==='BLUSA-01'),false);
    await configure({mostrarAgotados:true});assert.equal((await catalog()).productos.find(p=>p.codigo==='BLUSA-01').permiteSolicitud,false);
    assert.equal((await cart.consultar(buyer)).vendedores.length,0);assert.equal((await cart.consultar(otherBuyer)).vendedores.length,0);
    await assert.rejects(requests.crear({productoId:p1.id},otherBuyer),{status:409});
  });
  await t.test('reservas desde dos LIVE, asociación privada y cuenta global convencional',async()=>{
    await require('../src/services/liveService').actualizarEstadoLive(live.id,'finalizado',seller._id);
    live=await Live.create({vendedorId:seller._id,nombre:'SIMULADO segundo',estado:'activo'});await configure({productosIds:[p2.id],destacadoId:p2.id});await cab.connect(seller,live.id);
    await cab.simulate(seller,live.id,{type:'comment',username:'ana.demo',content:'Quiero VT002'});second=await Request.findOne({productoId:p2._id});await cab.decide(seller,live.id,second.id,'confirmar');
    const identity=require('../src/services/externalIdentityService').createIdentityService({enabled:()=>true,verifySenderLink:async p=>p});
    for(const sender of await Sender.find({vendedorId:seller._id,externalId:'fixture:ana.demo'}).select('+externalId')) await identity.linkSender(sender.id,seller.id,{senderId:sender.id,vendedorId:seller.id,usuarioId:buyer.id,plataforma:sender.plataforma,namespace:sender.namespace,externalId:sender.externalId,evidence:{method:'manual_verified',reference:randomUUID(),verifiedAt:new Date()}});
    const s=await cart.consultar(buyer);assert.equal(s.vendedores.length,1);assert.equal(s.vendedores[0].reservas.length,2);assert.equal(s.vendedores[0].totalActivoCentavos,100000);
    assert.notEqual(String(s.vendedores[0].reservas[0].liveId),String(s.vendedores[0].reservas[1].liveId));
  });
  const selection=()=>({vendedorId:seller.id,reservaIds:[first.id,second.id]});
  await t.test('revisión backend y confirmación conjunta idempotente sin doble stock, pago ni prórroga',async()=>{
    const before=await Product.find({_id:{$in:[p1._id,p2._id]}}).lean();const expiry=(await Request.findById(first._id)).venceEn;
    const quote=await cart.revisar(selection(),buyer);assert.equal(quote.totalCentavos,100000);
    await assert.rejects(cart.revisar(selection(),otherBuyer),{status:404});await assert.rejects(cart.revisar({...selection(),precio:1},buyer),{status:400});
    const a=await cart.confirmar(selection(),buyer),b=await cart.confirmar(selection(),buyer);assert.equal(String(a.confirmacionId),String(b.confirmacionId));assert.equal(b.repetida,true);
    assert.deepEqual(await Product.find({_id:{$in:[p1._id,p2._id]}}).lean(),before);assert.equal(await Pedido.countDocuments(),0);assert.deepEqual((await Request.findById(first._id)).venceEn,expiry);
  });
  await t.test('carrito por vendedor, vencimiento y cancelación conservan coherencia',async()=>{
    const r=await requests.crear({productoId:ownOther.id},buyer);await requests.resolver(String(r._id),'confirmar',otherSeller);
    assert.equal((await cart.consultar(buyer)).vendedores.length,2);
    await Request.updateOne({_id:r._id},{$set:{venceEn:new Date(Date.now()-1000)}});
    await assert.rejects(cart.revisar({vendedorId:otherSeller.id,reservaIds:[String(r._id)]},buyer),{status:409});
    await cart.cancelar({vendedorId:seller.id,reservaIds:[first.id]},buyer);assert.equal((await Product.findById(p1._id)).estado,'activo');assert.equal((await Request.findById(first._id)).estado,'cancelada');
    await assert.rejects(cart.cancelar({vendedorId:seller.id,reservaIds:[second.id]},otherBuyer),{status:404});
  });
  await t.test('HTTP público sanitizado, QR local, compras autenticadas y endpoints directos',async()=>{
    const server=require('../src/expressApp').listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
    const base=`http://127.0.0.1:${server.address().port}/api`;
    const token=await require('../src/services/sessionService').generarToken(buyer),other=await require('../src/services/sessionService').generarToken(otherBuyer);
    const call=(path,token)=>fetch(base+path,{headers:token?{Authorization:`Bearer ${token}`}:{}});
    try {
      let r=await call(`/public/catalogo/${seller.id}`);assert.equal(r.status,200);const s=await r.json();assert.equal(JSON.stringify(s).includes('ana.demo'),false);assert.equal(JSON.stringify(s).includes('cabina'),false);
      r=await call(`/public/catalogo/${seller.id}/qr`);assert.equal(r.status,200);assert.match(r.headers.get('content-type'),/image\/svg/);assert.match(await r.text(),/<svg/);
      assert.equal((await call('/carrito')).status,401);assert.equal((await call('/carrito',token)).status,200);assert.equal((await(await call('/carrito',other)).json()).vendedores.length,0);
      assert.equal((await call(`/solicitudes-apartado/${second.id}`,other)).status,404);
      assert.equal((await call('/auth/simulate',token)).status,404);
    } finally {await new Promise(r=>server.close(r));}
  });
  await t.test('finalizar no elimina compras verificadas y conserva precio reservado',async()=>{
    await require('../src/services/liveService').actualizarEstadoLive(live.id,'finalizado',seller._id);
    const result=await cart.consultar(buyer);const group=result.vendedores.find(g=>String(g.vendedorId)===seller.id);
    assert.equal(group.reservas.length,1);assert.equal(group.reservas[0].precioCentavos,65000);assert.equal(group.reservas[0].estadoPago,'pendiente');assert.equal((await catalog()).operacionLive,null);
  });
});
