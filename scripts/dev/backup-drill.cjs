const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), net = require('node:net');
const { spawn } = require('node:child_process'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const core = require('./backup.cjs'), mongoose = require('../../backend/node_modules/mongoose');
const pause = ms => new Promise(r=>setTimeout(r,ms));
async function seed(connection, objectRoot) {
  const models = require('../../backend/src/scripts/inicializarMongo').models(connection);
  for (const model of models) { await model.createCollection(); await model.createIndexes(); }
  const model = name => models.find(m=>m.modelName===name), O = mongoose.Types.ObjectId;
  const users = Array.from({length:4},()=>new O()), clients=Array.from({length:3},()=>new O()),
    products=Array.from({length:6},()=>new O()), lives=[new O(),new O()], orders=[new O(),new O(),new O()],
    reserves=[new O(),new O(),new O()], receipt=new O(), confirmation=new O(), sessions=users.map(()=>new O());
  const now = new Date(), future = new Date(Date.now()+86400000*30);
  const password = await require('../../backend/node_modules/bcryptjs').hash('M905 solo datos sinteticos 2026',10);
  await model('User').insertMany(users.map((_id,i)=>({_id,nombre:'M905 Cuenta '+i,email:'m905-'+i+'@example.invalid',password,
    rol:i<2?'vendedor':'cliente',estado:'activo',credentialVersion:'m905-cv',emailVerifiedAt:now,emailVerificationRequired:false})));
  await model('Sesion').insertMany(users.map((usuarioId,i)=>({_id:sessions[i],usuarioId,credentialVersion:'m905-cv',authenticatedAt:now,expiresAt:future})));
  await model('Cliente').insertMany(clients.map((_id,i)=>({_id,nombre:'M905 Cliente '+i,
    vendedorId:users[i===2?1:0],usuarioId:users[i===1?3:2]})));
  await model('PerfilVendedor').insertMany([0,1].map(i=>({vendedorId:users[i],nombrePublico:'M905 Tienda '+i,activo:true})));
  const prices=[120,80,50,65,90,95];
  await model('Producto').insertMany(products.map((_id,i)=>({_id,vendedorId:users[i<4?0:1],codigo:'M905-'+i,
    nombre:'M905 Producto '+i,precio:prices[i],estado:[2,3].includes(i)?'activo':'apartado',
    foto:i===2?'/m905-files/public/product-a.webp':i===3?'/m905-files/public/product-b.webp':undefined,
    reservaSolicitudId:i===0?reserves[0]:i===1?reserves[1]:i===5?reserves[2]:undefined,
    asignacionPedidoId:i===0?orders[0]:i===1?orders[1]:i===4?orders[2]:undefined})));
  await model('Live').insertMany(lives.map((_id,i)=>({_id,nombre:'M905 LIVE '+i,vendedorId:users[i],estado:i===0?'activo':'finalizado',fecha:now,
    cabina:{providerMode:'simulated',captura:false,catalogo:'completo',canales:'chat_vitrina'}})));
  await model('SolicitudApartado').insertMany(reserves.map((_id,i)=>({_id,compradorId:users[2],productoId:products[i===2?5:i],
    vendedorId:users[i===2?1:0],compradorNombre:'M905 comprador',productoNombre:'M905 pieza',tiendaNombre:'M905 tienda',
    estado:i===0?'pagada':'confirmada',precioRegistrado:i===2?95:prices[i],precioConfirmado:i===2?95:prices[i],
    confirmadoEn:now,venceEn:future,esPrueba:true,canalOrigen:'vitrina',pedidoId:i<2?orders[i]:undefined,
    comprobanteActualId:i===0?receipt:undefined,pagadoEn:i===0?now:undefined,confirmacionCompraId:i===0?confirmation:undefined})));
  await model('ConfirmacionCompra').create({_id:confirmation,compradorId:users[2],vendedorId:users[0],conjuntoKey:'M905-fixture',
    lineas:[{reservaId:reserves[0],cantidad:1,precioCentavos:12000}],totalCentavos:12000,confirmadoEn:now});
  await model('Pedido').insertMany(orders.map((_id,i)=>({_id,clienteId:clients[i===2?2:0],vendedorId:users[i===2?1:0],
    productoId:products[i===2?4:i],liveId:lives[i===2?1:0],producto:'M905 Producto '+i,cantidad:1,precio:i===2?90:prices[i],
    estadoPago:i===1?'pendiente':'pagado',estadoEntrega:i===0?'entregado':'pendiente',
    reservaSolicitudId:i<2?reserves[i]:undefined,comprobanteId:i===0?receipt:undefined,confirmacionCompraId:i===0?confirmation:undefined})));
  const receiptKey=users[0]+'/'+reserves[0]+'/'+receipt+'.webp';
  const sharp=require('../../backend/node_modules/sharp');
  const images=[
    {path:'public/product-a.webp',kind:'product',reference:'/m905-files/public/product-a.webp',visibility:'public',color:'#0d6b53'},
    {path:'public/product-b.webp',kind:'product',reference:'/m905-files/public/product-b.webp',visibility:'public',color:'#eeeeee'},
    {path:'private/'+receiptKey,kind:'receipt',reference:receiptKey,visibility:'private',color:'#aaaabb'},
  ];
  for(const f of images){const target=core.safeAsset(objectRoot,f.path);fs.mkdirSync(path.dirname(target),{recursive:true});
    fs.writeFileSync(target,await sharp({create:{width:16,height:16,channels:3,background:f.color}}).webp().toBuffer());}
  await model('Comprobante').create({_id:receipt,reservaId:reserves[0],compradorId:users[2],vendedorId:users[0],clavePrivada:receiptKey,
    tipo:'image/webp',tamano:fs.statSync(core.safeAsset(objectRoot,'private/'+receiptKey)).size,estado:'aprobado',recibidoEn:now,revisadoEn:now,revisadoPor:users[0]});
  await model('AuditoriaComercial').insertMany(reserves.map((entidadId,i)=>({tipo:'reserva_aceptada',actorId:users[i===2?1:0],
    vendedorId:users[i===2?1:0],entidadId,reservaIds:[entidadId],fecha:now})));
  const bson=mongoose.mongo.BSON;
  await connection.db.collection('_m905_bson_probe').insertOne({_id:new O(),long:bson.Long.fromString('9223372036854775806'),
    decimal:bson.Decimal128.fromString('1234.5678'),binary:new bson.Binary(Buffer.from([0,1,255])),date:now,double:new bson.Double(2),integer:new bson.Int32(2)});
  const assetsFile=path.join(path.dirname(objectRoot),'assets-input.json');
  fs.writeFileSync(assetsFile,JSON.stringify({root:objectRoot,files:images.map(({color,...f})=>f)}));
  return {users,clients,products,lives,orders,reserves,receipt,receiptKey,sessions,assetsFile};
}
async function relationships(db, f) {
  for(const p of await db.collection('productos').find().toArray()){
    assert(await db.collection('usuarios').findOne({_id:p.vendedorId}));
    if(p.reservaSolicitudId)assert(await db.collection('solicitudes_apartado').findOne({_id:p.reservaSolicitudId,productoId:p._id,vendedorId:p.vendedorId}));
    if(p.asignacionPedidoId)assert(await db.collection('pedidos').findOne({_id:p.asignacionPedidoId,productoId:p._id,vendedorId:p.vendedorId}));
  }
  for(const p of await db.collection('pedidos').find().toArray()){
    assert(await db.collection('clientes').findOne({_id:p.clienteId,vendedorId:p.vendedorId}));
    assert(await db.collection('lives').findOne({_id:p.liveId,vendedorId:p.vendedorId}));
    if(p.reservaSolicitudId)assert(await db.collection('solicitudes_apartado').findOne({_id:p.reservaSolicitudId,pedidoId:p._id}));
  }
  const c=await db.collection('comprobantes').findOne({_id:f.receipt});
  assert.equal(c.clavePrivada,f.receiptKey);
  assert(await db.collection('solicitudes_apartado').findOne({_id:c.reservaId,comprobanteActualId:c._id,compradorId:c.compradorId,vendedorId:c.vendedorId}));
  const confirmation=await db.collection('confirmaciones_compra').findOne({});
  assert(await db.collection('solicitudes_apartado').findOne({_id:confirmation.lineas[0].reservaId,confirmacionCompraId:confirmation._id}));
  return {products:6,orders:3,reservations:3,receipt:1,confirmation:1};
}
async function totals(db) {
  const documents=await db.collection('pedidos').find().toArray();
  return documents.reduce((r,p)=>{const cents=Math.round(p.precio*100)*p.cantidad;r.salesCents+=cents;
    r[p.estadoPago==='pagado'?'paidCents':'pendingCents']+=cents;r[p.estadoEntrega==='entregado'?'deliveredCents':'undeliveredCents']+=cents;return r;
  },{salesCents:0,paidCents:0,pendingCents:0,deliveredCents:0,undeliveredCents:0});
}
async function apiChecks(uri,files,f) {
  await mongoose.connect(uri,{autoIndex:false,autoCreate:false});
  process.env.JWT_SECRET=crypto.randomBytes(48).toString('hex');process.env.MONGO_URI=uri;process.env.APP_URL='http://127.0.0.1';
  const originalFetch=global.fetch, storage=require('../../backend/src/services/comprobanteStorage');
  const originalSign=storage.firmar, grants=new Map();
  const app=require('../../backend/node_modules/express')(), api=require('../../backend/src/expressApp');
  app.get('/m905-files/public/:file',(req,res)=>res.type('image/webp').sendFile(core.safeAsset(files,'public/'+req.params.file)));
  app.get('/m905-private/:grant',(req,res)=>{
    const grant=grants.get(req.params.grant);
    if(!grant || grant.until<Date.now())return res.sendStatus(404);
    res.set('Cache-Control','no-store').type('image/webp').sendFile(core.safeAsset(files,'private/'+grant.key));
  });
  app.use(api);
  const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
  const base='http://127.0.0.1:'+server.address().port;
  // Adaptador local de prueba, no Supabase: no publica el directorio privado.
  storage.firmar=async key=>{const grant=crypto.randomBytes(24).toString('hex');grants.set(grant,{key,until:Date.now()+60000});return{url:base+'/m905-private/'+grant,duraSegundos:60};};
  global.fetch=(url,options)=>{
    if(new URL(url).origin!==base)throw new Error('EXTERNAL_NETWORK_BLOCKED');
    return originalFetch(url,options);
  };
  const tokens=f.users.map((id,i)=>require('../../backend/node_modules/jsonwebtoken').sign({id:String(id),sid:String(f.sessions[i]),cv:'m905-cv'},process.env.JWT_SECRET,{algorithm:'HS256',expiresIn:'5m'}));
  const request=(url,user=0,options={})=>fetch(base+url,{...options,headers:{Authorization:'Bearer '+tokens[user],'Content-Type':'application/json',...options.headers}});
  try{
    let res=await request('/api/salud');assert.equal(res.status,200);assert.deepEqual(await res.json(),{ok:true});
    res=await request('/api/productos');assert.equal(res.status,200);assert.equal((await res.json()).length,4);
    res=await request('/api/pedidos');assert.equal(res.status,200);assert.equal((await res.json()).length,2);
    res=await request('/api/pedidos/'+f.orders[0],1);assert.equal(res.status,404);await res.text();
    res=await fetch(base+'/api/public/catalogo/'+f.users[0]);assert.equal(res.status,200);const catalog=await res.json();
    assert(!JSON.stringify(catalog).includes(f.receiptKey));assert(!JSON.stringify(catalog).includes('@example.invalid'));
    res=await fetch(base+'/m905-files/public/product-a.webp');assert.equal(res.status,200);assert.equal(core.sha(Buffer.from(await res.arrayBuffer())),core.sha(fs.readFileSync(core.safeAsset(files,'public/product-a.webp'))));
    const access='/api/solicitudes-apartado/'+f.reserves[0]+'/comprobantes/'+f.receipt+'/acceso';
    res=await request(access,3);assert([403,404].includes(res.status));await res.text();
    res=await request(access,2);assert.equal(res.status,200);const signed=await res.json();
    res=await fetch(signed.url);assert.equal(res.status,200);assert.equal(res.headers.get('cache-control'),'no-store');
    assert.equal(core.sha(Buffer.from(await res.arrayBuffer())),core.sha(fs.readFileSync(core.safeAsset(files,'private/'+f.receiptKey))));
    for(const grant of grants.values())grant.until=0;res=await fetch(signed.url);assert.equal(res.status,404);await res.text();
    res=await fetch(base+'/m905-files/private/'+f.receiptKey);assert.equal(res.status,404);await res.text();
    const body=JSON.stringify({clienteId:String(f.clients[0]),productoId:String(f.products[2]),liveId:String(f.lives[0]),cantidad:1,precio:50});
    res=await request('/api/pedidos',0,{method:'POST',body});assert.equal(res.status,201);await res.json();
    res=await request('/api/pedidos',0,{method:'POST',body});assert.equal(res.status,409);await res.text();
    return ['health_200','seller_products_4','seller_orders_2','other_seller_denied','public_catalog_sanitized','public_image_bytes',
      'other_buyer_receipt_denied','receipt_restored_bytes','receipt_grant_expires','private_directory_not_public','create_order_201','double_sale_409'];
  }finally{storage.firmar=originalSign;global.fetch=originalFetch;server.closeAllConnections();await new Promise(r=>server.close(r));await mongoose.disconnect();delete process.env.JWT_SECRET;delete process.env.MONGO_URI;}
}
async function run() {
  const repo=path.resolve(__dirname,'../..');
  if(!fs.existsSync(path.join(repo,'.git')) || !fs.statSync(path.join(repo,'.git')).isFile())throw new core.BackupError('WORKTREE_REQUIRED');
  const tools=process.env.MIO_BACKUP_TOOLS_DIR;
  if(!tools)throw new core.BackupError('TOOLS_REQUIRED');
  const env=core.cleanEnv();for(const key of Object.keys(process.env))delete process.env[key];Object.assign(process.env,env,{NODE_ENV:'test',COMMERCE_ENABLED:'false'});
  const run=crypto.randomBytes(8).toString('hex'), root=path.join(os.tmpdir(),'mio-m905-'+run);
  core.privateDirectory(root);
  const keyDir=path.join(root,'separate-key');core.privateDirectory(keyDir);
  const keyFile=path.join(keyDir,'recovery.key');fs.writeFileSync(keyFile,crypto.randomBytes(32),{mode:0o600,flag:'wx'});
  const config={tools:path.resolve(tools),keyFile};
  const source='mio_pruebas_m905_source_'+run, target='mio_pruebas_m905_restore_'+run;
  await new Promise((resolve,reject)=>{const s=net.createServer();s.once('error',reject);s.listen(core.PORT,'127.0.0.1',()=>s.close(resolve));});
  const dbpath=path.join(root,'mongo');core.privateDirectory(dbpath);
  const binary=require('./config.cjs').mongoBinary;
  const child=spawn(binary,['--bind_ip','127.0.0.1','--port',String(core.PORT),'--dbpath',dbpath,'--replSet','mioM905','--logpath',path.join(root,'mongo.log'),'--quiet'],{windowsHide:true,stdio:'ignore',env:core.cleanEnv()});
  let admin, sourceConnection, restoredConnection;
  const report={status:'FAILED',startedAt:new Date().toISOString(),runDirectory:root,source,target,stages:{},checks:[]};
  const measured=async(name,fn)=>{const start=performance.now();const value=await fn();report.stages[name]={durationMs:Math.round(performance.now()-start),result:'PASSED'};return value;};
  try{
    for(let i=0;i<60;i++){try{admin=await mongoose.createConnection('mongodb://127.0.0.1:'+core.PORT+'/admin?directConnection=true',{serverSelectionTimeoutMS:300}).asPromise();break;}catch{await pause(100);}}
    if(!admin)throw new core.BackupError('MONGO_START_FAILED');
    const options=await admin.db.admin().command({getCmdLineOpts:1});
    assert.equal(fs.realpathSync(options.parsed.storage.dbPath),fs.realpathSync(dbpath));
    await admin.db.admin().command({replSetInitiate:{_id:'mioM905',members:[{_id:0,host:'127.0.0.1:'+core.PORT}]}});
    let primary=false;for(let i=0;i<80;i++){if((await admin.db.admin().command({hello:1})).isWritablePrimary){primary=true;break;}await pause(100);}
    assert(primary);
    sourceConnection=await core.connect(source);
    const objects=path.join(root,'source-files');core.privateDirectory(objects);
    const fixture=await measured('seed',()=>seed(sourceConnection,objects));
    const before=await measured('initial_integrity',()=>core.snapshot(sourceConnection.db));
    const beforeTotals=await totals(sourceConnection.db);await relationships(sourceConnection.db,fixture);
    const backupDir=path.join(root,'backup');
    report.backup=await measured('backup',()=>core.backup({source,confirm:source,output:backupDir,assets:fixture.assetsFile,config}));
    await measured('verify',()=>core.verify({backupDir,config}));
    const independent=path.join(os.tmpdir(),'mio-m905-independent-'+run);core.privateDirectory(independent);
    const copy=path.join(independent,'backup');fs.cpSync(backupDir,copy,{recursive:true});report.independentCopy=copy;
    await measured('independent_copy_verify',()=>core.verify({backupDir:copy,config}));
    const damaged=path.join(root,'damaged-package');fs.cpSync(backupDir,damaged,{recursive:true});
    const archivePath=path.join(damaged,'0000.enc'), bytes=fs.readFileSync(archivePath);bytes[20]^=1;fs.writeFileSync(archivePath,bytes);
    await assert.rejects(core.verify({backupDir:damaged,config}));report.checks.push('damaged_archive_rejected');
    await assert.rejects(core.restore({backupDir:damaged,target,confirm:target,files:path.join(root,'must-not-exist'),config}));
    assert.equal((await admin.useDb(target).db.listCollections().toArray()).length,0);report.checks.push('corruption_rejected_before_target_write');
    const recoveredFiles=path.join(root,'restored-files');
    const restored=await measured('restore',()=>core.restore({backupDir:copy,target,confirm:target,files:recoveredFiles,config}));
    report.collections=before.map(c=>({name:c.name,before:c.count,after:restored.collections.find(x=>x.name===c.name).count,indexes:c.indexes.length}));
    restoredConnection=await core.connect(target);
    report.relations=await measured('relations',()=>relationships(restoredConnection.db,fixture));
    report.totalsBefore=beforeTotals;report.totalsAfter=await totals(restoredConnection.db);assert.deepEqual(report.totalsAfter,beforeTotals);
    const probe=await restoredConnection.db.collection('_m905_bson_probe').findOne({},{promoteValues:false});
    assert.equal(probe.long.toString(),'9223372036854775806');assert.equal(probe.decimal.toString(),'1234.5678');assert.equal(probe.double._bsontype,'Double');assert.equal(probe.integer._bsontype,'Int32');assert(probe.date instanceof Date);assert.equal(probe.binary._bsontype,'Binary');
    report.checks.push('raw_bson_types_and_hashes_equal','all_index_definitions_equal','business_totals_equal','files_hashes_equal');
    const product=await restoredConnection.db.collection('productos').findOne({_id:fixture.products[2]});delete product._id;
    await assert.rejects(restoredConnection.db.collection('productos').insertOne(product),e=>e.code===11000);report.checks.push('unique_product_index_enforced');
    await assert.rejects(core.restore({backupDir:copy,target,confirm:target,files:path.join(root,'must-not-create'),config}),e=>e.code==='TARGET_NOT_EMPTY');
    assert(!fs.existsSync(path.join(root,'must-not-create')));report.checks.push('existing_target_rejected');
    await restoredConnection.close();restoredConnection=null;await sourceConnection.close();sourceConnection=null;
    report.api=await measured('application_checks',()=>apiChecks('mongodb://127.0.0.1:'+core.PORT+'/'+target+'?directConnection=true',recoveredFiles,fixture));
    report.restoredFiles=restored.files;report.status='PASSED';report.finishedAt=new Date().toISOString();
    return report;
  }finally{
    await sourceConnection?.close().catch(()=>{});await restoredConnection?.close().catch(()=>{});
    if(admin){try{const opt=await admin.db.admin().command({getCmdLineOpts:1});if(fs.realpathSync(opt.parsed.storage.dbPath)===fs.realpathSync(dbpath))await admin.db.admin().command({shutdown:1});}catch{}await admin.close().catch(()=>{});}
    if(child.exitCode===null){await Promise.race([new Promise(r=>child.once('exit',r)),pause(3000)]);if(child.exitCode===null)child.kill();}
    fs.writeFileSync(path.join(root,'drill-result.json'),JSON.stringify(report,null,2)); // Diagnóstico privado fuera del repositorio.
  }
}
if(require.main===module)run().then(r=>console.log(JSON.stringify(r))).catch(error=>{
  require('../../backend/src/services/operationalLog').write('error','backup','backup_failed',{category:'unexpected'});
  console.error(JSON.stringify({status:'FAILED',code:error instanceof core.BackupError?error.code:'DRILL_CHECK_FAILED'}));process.exitCode=1;
});
module.exports={run};
