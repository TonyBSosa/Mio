const {test, afterEach, mock} = require('node:test');
const assert = require('node:assert/strict');
const {EventEmitter} = require('node:events');
const settings = require('../src/config/liveObservationConfig');
const sellerId = '507f1f77bcf86cd799439101', liveId = '507f1f77bcf86cd799439102';
const user = {_id:sellerId,rol:'vendedor'};
const environment = () => ({TIKTOK_LIVE_OBSERVATION_ENABLED:'true',MIO_BETA_PROFILE:'render-sandbox',NODE_ENV:'production',
  TIKTOK_LIVE_ACCESS_CONFIRMED:'true',LIVE_CAPTURE_MODE:'off',LIVE_PURCHASE_DETECTION_ENABLED:'false',
});
afterEach(() => mock.restoreAll());
test('observación: permiso general, sin lista o vencimiento individual y secretos solo servidor', () => {
  assert.equal(settings.configuration({}),null);
  const env = environment();
  assert.equal(settings.access({vendedorId:sellerId,handle:'authorized.seller'},env),true);
  assert.equal(settings.access({}, {...env,TIKTOK_LIVE_OBSERVATION_UNTIL:'1',TIKTOK_LIVE_AUTHORIZED_SELLERS:'{}'}),true);
  for (const patch of [{TIKTOK_LIVE_OBSERVATION_ENABLED:'typo'},{TIKTOK_LIVE_ACCESS_CONFIRMED:'false'},
    {NODE_ENV:'test'},{MIO_BETA_PROFILE:''},{LIVE_CAPTURE_MODE:'simulated'},
    {LIVE_PURCHASE_DETECTION_ENABLED:'true'},{BUYER_LINKING_MODE:'experimental'},
    {EULER_API_KEY:'private\nkey'}]) assert.throws(()=>settings.configuration({...env,...patch}));
  assert.equal(JSON.stringify(settings.configuration({...env,EULER_API_KEY:'synthetic-key'})).includes('synthetic-key'),false);
});

function fixture() {
  const Live = require('../src/models/lives');
  let allowed = true, active = true;
  mock.method(Live,'findOne',query=>({session:async()=>query.vendedorId===sellerId ?
    {_id:query._id,vendedorId:sellerId,estado:active?'activo':'pausado',cabina:{captura:true,providerMode:'tiktok',handle:'historical.handle'}}:null}));
  // Cualquier escritura/servicio comercial sería un fallo, incluso con captura histórica true.
  for (const name of ['observacionLive','emisorExterno','solicitudApartado','productos']) {
    const model = require('../src/models/'+name);
    for (const method of ['find','findOne','create','createIndexes','updateOne','findOneAndUpdate']) mock.method(model,method,()=>{throw new Error('Acceso comercial inesperado: '+name);});
  }
  mock.method(Live,'updateOne',()=>{throw new Error('Escritura LIVE inesperada');});
  mock.method(require('../src/services/inventarioService'),'transaccion',()=>{throw new Error('Transacción comercial inesperada');});
  mock.method(require('../src/models/users'),'findById',async()=>({...user,estado:'activo'}));
  mock.method(require('../src/config/renderBetaConfig'),'accountAllowed',()=>true);
  const providers=[];
  class Provider extends EventEmitter {
    constructor(context){super();Object.assign(this,context);this.state='disconnected';this.generation=0;this.starts=0;this.roomId='123';}
    status(){return {provider:'tiktok',state:this.state,retries:0};}
    async start(){if(this.state!=='connected'){this.starts++;this.generation++;this.state='connected';}}
    async stop(){this.generation++;this.state='disconnected';}
  }
  const service = require('../src/live/cabinaService').createCabinaService({observationOnly:true,
    externalAccess:({vendedorId})=>allowed&&vendedorId===sellerId,
    resolveIdentity:async()=>({handle:'authorized.seller',identityId:'verified-identity',identityRevision:1}),
    createProvider:context=>{const p=new Provider(context);providers.push(p);return p;}});
  const emit = (id,type='comment',content='Mío VT002') => providers[0].emit('event',Object.freeze({id,type,content,username:'viewer',nickname:'viewer',receivedAt:new Date().toISOString(),value:2,source:'TIKTOK_LIVE',context:{vendedorId:sellerId,liveId,roomId:'123',generation:String(providers[0].generation)}}));
  return {service,providers,emit,revoke:()=>allowed=false,pause:()=>active=false};
}
test('cabina real: lectura propia, sin acceso ajeno/cliente ni configuración comercial',async()=>{
  const f=fixture();
  assert.equal((await f.service.snapshot(user,liveId)).observationOnly,true);
  await assert.rejects(f.service.snapshot({...user,rol:'cliente'},liveId),{status:403});
  await assert.rejects(f.service.snapshot({_id:'507f1f77bcf86cd799439109',rol:'vendedor'},liveId),{status:403});
  await assert.rejects(f.service.snapshot(user,'invalid'),{status:400});
  await assert.rejects(f.service.configure(user,liveId,{captura:true}),{status:403});
  await assert.rejects(f.service.connect(user,liveId),{status:403});
  await assert.rejects(f.service.connect(user,liveId,{consentimiento:false}),{status:403});
  await assert.rejects(f.service.connect(user,liveId,{consentimiento:true,handle:'victim'}),{status:403});
  assert.equal(f.providers.length,0);
  await f.service.close();
});
test('conectar concurrente reutiliza proveedor; comentarios duplicados no generan reservas ni escrituras',async()=>{
  const f=fixture();
  await Promise.all([f.service.connect(user,liveId,{consentimiento:true}),f.service.connect(user,liveId,{consentimiento:true})]);
  assert.equal(f.providers.length,1);assert.equal(f.providers[0].starts,1);
  for(const [id,type] of [['one','comment'],['one','comment'],['two','like'],['two','like'],['three','gift'],['four','follow'],['five','viewers']]) f.emit(id,type);
  await f.service.drain(user,liveId);
  const s=await f.service.snapshot(user,liveId);
  assert.equal(s.comments.length,1);assert.equal(s.comments[0].content,'Mío VT002');assert.equal(s.stats.likes,2);
  assert.equal(s.stats.gifts,1);assert.equal(s.stats.followers,1);assert.equal(s.stats.viewers,2);assert.equal(s.stats.reservas,0);
  await assert.rejects(f.service.connect(user,'507f1f77bcf86cd799439103',{consentimiento:true}),{status:409});
  await f.service.disconnect(user,liveId);f.emit('late');await f.service.drain(user,liveId);
  const stopped=await f.service.snapshot(user,liveId);
  assert.equal(stopped.connection.state,'disconnected');assert.equal(stopped.comments.length,1);
  await f.service.connect(user,liveId,{consentimiento:true});f.emit('one');await f.service.drain(user,liveId);
  assert.equal((await f.service.snapshot(user,liveId)).comments.length,1);
  await f.service.close();assert.equal(f.providers[0].listenerCount('event'),0);
});
test('revocación y pausa cierran captura aunque no haya navegador conectado',async()=>{
  const f=fixture();await f.service.connect(user,liveId,{consentimiento:true});f.revoke();await f.service.enforceAccess();
  assert.equal(f.providers[0].state,'disconnected');await f.service.close();
});
test('pausar o finalizar conserva el LIVE y detiene observación',async()=>{
  const f=fixture();await f.service.connect(user,liveId,{consentimiento:true});f.pause();await f.service.enforceAccess();
  assert.equal(f.providers[0].state,'disconnected');await assert.rejects(f.service.connect(user,liveId,{consentimiento:true}),{status:409});await f.service.close();
});
