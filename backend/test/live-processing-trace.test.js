const {test}=require('node:test');
const assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const log=require('../src/services/operationalLog');
const {TikTokLiveProvider,normalizeTikTok}=require('../src/live/tiktokProvider');
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
function collect(t){
  const lines=[];
  t.mock.method(console,'log',line=>lines.push(JSON.parse(line)));
  t.mock.method(console,'error',line=>lines.push(JSON.parse(line)));
  return lines;
}
test('LIVE: etiquetas neutrales no sustituyen username ni sujeto estable',()=>{
  const context={roomId:'90001',vendedorId:'507f1f77bcf86cd799439101',liveId:'507f1f77bcf86cd799439102',generation:'1'};
  for(const user of [{id:'7001'},{id:'7001',uniqueId:''},{id:'7001',uniqueId:'@invalido'}]){
    const event=normalizeTikTok('comment',{msgId:'1001',user,content:'P001'},context);
    assert.equal(event.username,'');assert.equal(event.nickname,'Comprador de LIVE');
    assert.equal(event.sender.externalId,'7001');assert.ok(Object.isFrozen(event));
  }
  assert.equal(normalizeTikTok('comment',{msgId:'1001',user:{uniqueId:'Comprador'},content:'P001'},context),null);
});
test('LIVE: serializador admite solo etapas, resultados y códigos cerrados sin datos privados',()=>{
  const entry=log.record('error','integration','live_processing',{etapa:'live_rollback',falloEn:'live_request',
    resultado:'error',codigo:'LIVE_VALIDATION',campo:'compradorNombre',intento:2,
    username:'PRIVATE_USER',content:'PRIVATE_COMMENT',externalId:'PRIVATE_ID',productoId:'PRIVATE_PRODUCT',
    message:'PRIVATE_PASSWORD',stack:'PRIVATE_STACK',headers:{Authorization:'PRIVATE_TOKEN'}});
  assert.equal(entry.etapa,'live_rollback');assert.equal(entry.falloEn,'live_request');assert.equal(entry.intento,2);
  assert.equal(entry.campo,'compradorNombre');assert.doesNotMatch(JSON.stringify(entry),/PRIVATE/);
  const rejected=log.record('info','integration','live_processing',{etapa:'PRIVATE',falloEn:'PRIVATE',resultado:'PRIVATE',codigo:'PRIVATE',campo:'PRIVATE',intento:101});
  for(const field of ['etapa','falloEn','resultado','codigo','campo','intento'])assert.equal(rejected[field],undefined);
  assert.equal(log.record('info','http','request_completed',{etapa:'live_request',codigo:'LIVE_VALIDATION'}).etapa,undefined);
});
test('LIVE: correlación independiente de HTTP, intentos separados y un único resultado terminal',async t=>{
  const lines=collect(t);
  await log.context.run({requestId:'PRIVATE_CLIENT_VALUE'},()=>log.withLiveComment(async()=>{
    log.liveStep('live_received');
    await log.withLiveComment(async()=>{log.liveStep('live_transaction');log.liveStep('live_request','tentative');});
    log.liveStep('live_transaction');log.liveStep('live_reservation','tentative');log.liveStep('live_commit','confirmed');
    log.liveFailure(new Error('PRIVATE_AFTER_COMMIT'),true);
  }));
  assert.ok(lines.length>4);assert.match(lines[0].requestId,uuid);
  assert.equal(new Set(lines.map(l=>l.requestId)).size,1);
  assert.equal(lines.filter(l=>l.etapa==='live_commit').length,1);
  assert.equal(lines.at(-1).intento,2);assert.equal(lines.at(-1).resultado,'confirmed');
  await log.withLiveComment(()=>log.liveStep('live_received'));
  assert.notEqual(lines.at(-1).requestId,lines[0].requestId);assert.doesNotMatch(JSON.stringify(lines),/PRIVATE/);
});
test('LIVE: rollback conserva etapa y campo seguro; commit desconocido nunca se anuncia revertido',t=>{
  const lines=collect(t);
  log.withLiveComment(()=>{log.liveStep('live_transaction');log.liveStep('live_request');
    log.liveFailure({name:'ValidationError',message:'PRIVATE',errors:{compradorNombre:{value:'PRIVATE'}}},true);});
  assert.equal(lines.at(-1).etapa,'live_rollback');assert.equal(lines.at(-1).falloEn,'live_request');
  assert.equal(lines.at(-1).codigo,'LIVE_VALIDATION');assert.equal(lines.at(-1).campo,'compradorNombre');
  log.withLiveComment(()=>{log.liveStep('live_transaction');log.liveFailure({errorLabels:['UnknownTransactionCommitResult'],message:'PRIVATE'},true);});
  assert.equal(lines.at(-1).etapa,'live_transaction_unknown');assert.equal(lines.at(-1).codigo,'LIVE_COMMIT_UNKNOWN');
  assert.doesNotMatch(JSON.stringify(lines),/PRIVATE/);
});
test('LIVE: fallo del destino de logs no afecta a la operación',t=>{
  t.mock.method(console,'log',()=>{throw new Error('sink unavailable');});
  assert.equal(log.withLiveComment(()=>{log.liveStep('live_request');log.liveStep('live_commit','confirmed');return 42;}),42);
});
test('LIVE: recepción, normalización y descarte del SDK comparten correlación sin exponer payload',async t=>{
  const lines=collect(t);let connection;
  class Connector extends EventEmitter{constructor(){super();connection=this;}async connect(){return {roomId:'90001'};}async disconnect(){}}
  const provider=new TikTokLiveProvider({handle:'fixture',vendedorId:'507f1f77bcf86cd799439101',liveId:'507f1f77bcf86cd799439102',
    authorize:()=>true,loadConnector:async()=>({VERSION:'0.2.2',TikTokLiveConnection:Connector})});
  t.after(()=>provider.stop());await provider.start();
  const received=[];provider.on('event',e=>received.push({e,requestId:log.context.getStore().requestId}));
  connection.emit('chat',{msgId:'1001',user:{id:'7001',uniqueId:'private.user'},content:'PRIVATE_COMMENT'});
  assert.equal(received.length,1);assert.equal(lines.at(-1).etapa,'live_normalized');
  assert.equal(received[0].requestId,lines.at(-1).requestId);
  connection.emit('chat',{user:{id:'7001'},content:'PRIVATE_COMMENT'});
  assert.equal(received.length,1);assert.equal(lines.at(-1).codigo,'LIVE_INVALID_EVENT');
  assert.equal(lines.at(-1).etapa,'live_dropped');assert.doesNotMatch(JSON.stringify(lines),/private\.user|PRIVATE_COMMENT|"(externalId|roomId|content|username)"/);
});
