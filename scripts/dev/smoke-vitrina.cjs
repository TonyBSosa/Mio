const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const {root,local,load,databaseConnection}=require('./config.cjs');
(async()=>{
 const config=load(),c=await databaseConnection();await c.close();
 const health=await fetch('http://127.0.0.1:3007/__dev/health').then(r=>r.json());assert.equal(health.instanceId,config.instanceId);assert.equal(health.flags.LIVE_CAPTURE_MODE,'simulated');
 const access=JSON.parse(fs.readFileSync(path.join(local,'dev-access.json'),'utf8'));
 const call=async(url,token,method='GET',body)=>{const r=await fetch('http://127.0.0.1:3007/api'+url,{method,headers:{...(token?{Authorization:`Bearer ${token}`} : {}),'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});let data;try{data=await r.json();}catch{}return{status:r.status,data};};
 const login=async key=>{const a=access.accounts.find(a=>a.key===key),r=await call('/auth/login',null,'POST',{email:a.email,password:a.password});assert.equal(r.status,200);return r.data.token;};
 const seller=await login('sellerA'),buyer=await login('buyerA'),other=await login('buyerB'),checks=[];
 const file=path.join(root,'docs/integracion/smoke-vitrina-7.7.1.json'),privateFile=path.join(local,'vitrina-smoke-private.json');
 try{
  if(process.argv.includes('--verify-restart')){
   const previous=JSON.parse(fs.readFileSync(privateFile,'utf8')),cart=(await call('/carrito',buyer)).data;
   const lines=cart.vendedores.flatMap(g=>g.reservas);for(const id of previous.reservaIds)assert.ok(lines.some(r=>r.reservaId===id&&r.compradorConfirmadoEn&&r.estadoPago==='pendiente'));
   const report=JSON.parse(fs.readFileSync(file,'utf8'));report.checks.push('verified_buyer_reservations_survive_actual_service_restart');report.passed=report.checks.length;report.restartVerifiedAt=new Date().toISOString();fs.writeFileSync(file,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));return;
  }
  let live=(await call('/lives/activo/actual',seller)).data;if(!live){const r=await call('/lives',seller,'POST',{nombre:'Ensayo vitrina SIMULADO',estado:'activo'});assert.equal(r.status,201);live=r.data;}
  const products=[];for(let i=0;i<3;i++){const r=await call('/productos',seller,'POST',{nombre:`Vitrina ficticia ${i}`,codigo:`V75-${Date.now().toString(36)}-${i}`,precio:i===0?350:650});assert.equal(r.status,201);products.push(r.data);}
  const base=`/cabina/${live._id}`,pub=`/public/catalogo/507f1f77bcf86cd799439101`;
  await call(base+'/disconnect',seller,'POST',{});
  const configure=async data=>{const r=await call(base+'/config',seller,'PATCH',data);assert.equal(r.status,200);};
  await configure({providerMode:'simulated',productosIds:products.slice(0,2).map(p=>p._id),destacadoId:products[0]._id,catalogo:'completo',canales:'chat_vitrina',mostrarAgotados:false});
  let publicState=(await call(pub)).data;assert.equal(publicState.productos.length,2);assert.equal(JSON.stringify(publicState).includes(products[2]._id),false);assert.equal(JSON.stringify(publicState).includes('productosIds'),false);checks.push('public_complete_catalog_sanitized');
  await configure({catalogo:'oculto'});publicState=(await call(pub)).data;assert.equal(publicState.productos.length,0);assert.equal(publicState.operacionLive.destacado,null);assert.equal((await call('/solicitudes-apartado',other,'POST',{productoId:products[0]._id})).status,409);checks.push('hidden_products_and_direct_requests_blocked');
  await configure({catalogo:'progresivo',canales:'chat'});assert.equal((await call(pub)).data.productos.length,1);assert.equal((await call('/solicitudes-apartado',other,'POST',{productoId:products[0]._id})).status,409);checks.push('progressive_and_chat_only_policy_enforced');
  await configure({destacadoId:products[1]._id,canales:'chat_vitrina'});publicState=(await call(pub)).data;assert.equal(publicState.productos.length,2);assert.equal(publicState.operacionLive.destacado.codigo,products[1].codigo);checks.push('featured_changes_keep_previous_presentations');
  assert.equal((await call(base+'/connect',seller,'POST',{})).status,200);
  for(const p of products.slice(0,2)){assert.equal((await call(base+'/simulate',seller,'POST',{type:'comment',username:'ana.demo',content:`Mío ${p.codigo}`})).status,200);const s=(await call(base,seller)).data,o=s.solicitudes.find(o=>o.productoId===p._id);assert.ok(o.solicitudId);assert.equal((await call(base+`/requests/${o.solicitudId}`,seller,'POST',{accion:'confirmar'})).status,200);}
  checks.push('cabina_two_reservations_share_real_inventory');
  assert.equal((await call(pub)).data.productos.length,0);checks.push('public_availability_updates_without_buyer_information');
  execFileSync(process.execPath,[path.join(root,'scripts/dev/link-cabina-buyer.cjs')],{windowsHide:true,stdio:'pipe'});
  const cart=(await call('/carrito',buyer)).data,g=cart.vendedores.find(g=>g.vendedorId==='507f1f77bcf86cd799439101');const ids=g.reservas.filter(r=>products.slice(0,2).some(p=>p._id===r.productoId)).map(r=>r.reservaId);assert.equal(ids.length,2);checks.push('private_fixture_link_and_conventional_buyer_recovery');
  const bad=(await call('/carrito',other)).data;assert.equal(JSON.stringify(bad).includes(ids[0]),false);assert.equal((await call(`/solicitudes-apartado/${ids[0]}`,other)).status,404);checks.push('other_buyer_cannot_recover_reservations');
  const body={vendedorId:g.vendedorId,reservaIds:ids};assert.equal((await call('/carrito/revisar',buyer,'POST',{...body,precio:1})).status,400);
  const quote=await call('/carrito/revisar',buyer,'POST',body);assert.equal(quote.status,200);assert.equal(quote.data.totalCentavos,100000);checks.push('server_quote_and_tampered_price_rejection');
  const ordersBefore=(await call('/pedidos',seller)).data.length;const a=await call('/carrito/confirmar',buyer,'POST',body),b=await call('/carrito/confirmar',buyer,'POST',body);assert.equal(a.status,200);assert.equal(a.data.confirmacionId,b.data.confirmacionId);assert.equal(b.data.repetida,true);assert.equal(a.data.pagoGenerado,false);assert.equal((await call('/pedidos',seller)).data.length,ordersBefore);checks.push('joint_confirmation_idempotent_unpaid_no_new_orders');
  assert.equal((await call(`/lives/${live._id}/estado`,seller,'PATCH',{estado:'finalizado'})).status,200);publicState=(await call(pub)).data;assert.equal(publicState.operacionLive,null);assert.ok(publicState.productos.some(p=>p._id===products[2]._id));checks.push('live_end_restores_normal_publication');
  const after=(await call('/carrito',buyer)).data.vendedores.flatMap(g=>g.reservas);for(const r of g.reservas.filter(r=>ids.includes(r.reservaId))){const now=after.find(x=>x.reservaId===r.reservaId);assert.equal(now.venceEn,r.venceEn);assert.equal(now.precioCentavos,r.precioCentavos);assert.equal(now.estadoPago,'pendiente');}checks.push('reserves_prices_and_expiry_survive_live_end');
  const qr=await fetch('http://127.0.0.1:3007/api'+pub+'/qr');assert.equal(qr.status,200);assert.match(await qr.text(),/<svg/);checks.push('canonical_qr_generated_locally');
  fs.writeFileSync(privateFile,JSON.stringify({reservaIds:ids}));const report={measuredAt:new Date().toISOString(),source:'SIMULATED',identity:'PRIVATE_FIXTURE_VERIFICATION_ONLY',mongodb:'REAL_DEV_REPLICA_SET',http:'REAL_LOOPBACK',checks,passed:checks.length,failed:0};fs.writeFileSync(file,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
 }finally{for(const token of[seller,buyer,other])await call('/auth/logout',token,'POST',{});}
})().catch(e=>{console.error('Smoke vitrina falló:',e.message);process.exitCode=1;});
