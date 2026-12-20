const { test } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const { EventEmitter } = require('node:events');
const { createHealthHandler } = require('../src/services/healthService');
const log = require('../src/services/operationalLog');
const { requestLog, errorHandler } = require('../src/middlewares/operationalMiddleware');

async function serve(t, app) {
  const server = app.listen(0, '127.0.0.1');
  await new Promise(r => server.once('listening', r));
  t.after(() => new Promise(r => { server.closeAllConnections(); server.close(r); }));
  return 'http://127.0.0.1:' + server.address().port;
}
function collect(t) {
  const lines = [];
  t.mock.method(console, 'log', s => lines.push(JSON.parse(s)));
  t.mock.method(console, 'error', s => lines.push(JSON.parse(s)));
  return lines;
}
for (const [name, connection, expected] of [
  ['disponible', {readyState:1,db:{command:async()=>({ok:1})}},200],
  ['desconectado', {readyState:0},503],
  ['error', {readyState:1,db:{command:async()=>{throw new Error('mongodb://secret:password@private/');}}},503],
  ['tiempo agotado', {readyState:1,db:{command:()=>new Promise(()=>{})}},503],
]) test('salud: '+name+' responde seguro y sin caché', async t => {
  const app=express(); app.get('/api/salud',createHealthHandler({connection,timeoutMs:40}));
  const url=await serve(t,app), start=performance.now();
  const res=await fetch(url+'/api/salud');
  assert.equal(res.status,expected);assert.deepEqual(await res.json(),{ok:expected===200});
  assert.match(res.headers.get('cache-control'),/no-store/);assert.match(res.headers.get('content-type'),/json/);
  assert.ok(performance.now()-start<1500);
});
test('salud comparte solo el ping en curso y vuelve a consultar después', async t => {
  let calls=0, release;const connection={readyState:1,db:{command:()=>{calls++;return new Promise(r=>release=r);}}};
  const handler=createHealthHandler({connection,timeoutMs:200});
  const response=()=>({locals:{},set(){},status(n){this.code=n;return this;},json(x){this.body=x;}});
  const a=response(),b=response(),pa=handler({},a),pb=handler({},b);assert.equal(calls,1);release({ok:1});await Promise.all([pa,pb]);
  assert.equal(a.code,200);assert.equal(b.code,200);
  const c=response(),pc=handler({},c);assert.equal(calls,2);connection.readyState=0;release({ok:1});await pc;assert.equal(c.code,503);
});
test('salud está montada públicamente en Express sin JWT ni detalles internos', async t => {
  collect(t);
  const url=await serve(t,require('../src/expressApp'));
  const res=await fetch(url+'/api/salud');
  assert.equal(res.status,503);assert.deepEqual(await res.json(),{ok:false});assert.ok(res.headers.get('x-request-id'));
});
test('un fallo comercial queda correlacionado una vez, sin contenido sensible', async t => {
  const lines=collect(t), service=require('../src/services/pedidoService');
  t.mock.method(service,'crearPedido',async()=>{throw new TypeError('password=SECRETO JWT https://private/?signed=SECRETO');});
  const app=express();app.use(requestLog,express.json());
  app.post('/api/pedidos',(req,res,next)=>{req.usuario={_id:'507f1f77bcf86cd799439101'};next();},require('../src/controllers/pedidoController').crearPedido);
  app.use(errorHandler);const url=await serve(t,app);
  const res=await fetch(url+'/api/pedidos?token=SECRETO',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer SECRETO',Cookie:'session=SECRETO','X-Request-Id':'SECRETO'},body:JSON.stringify({cliente:'SECRETO',password:'SECRETO'})});
  assert.equal(res.status,500);assert.deepEqual(await res.json(),{mensaje:'Error al crear pedido'});
  assert.equal(lines.length,1);assert.equal(lines[0].category,'unexpected');assert.equal(lines[0].area,'pedidos');
  assert.equal(lines[0].requestId,res.headers.get('x-request-id'));assert.ok(lines[0].durationMs>=0);
  assert.doesNotMatch(JSON.stringify(lines),/SECRETO|password|Bearer|Cookie/);
});
test('validación, autorización, parser y excepciones no se confunden', async t => {
  const lines=collect(t),app=express();app.use(requestLog,express.json());
  app.get('/api/clientes/:id',(_req,res)=>res.status(403).json({mensaje:'Acceso no autorizado'}));
  app.post('/api/pedidos',()=>{throw new Error('SECRETO stack proveedor');});app.use(errorHandler);
  const url=await serve(t,app);
  let res=await fetch(url+'/api/clientes/SECRETO?email=SECRETO');assert.equal(res.status,403);await res.text();
  res=await fetch(url+'/api/pedidos',{method:'POST',headers:{'Content-Type':'application/json'},body:'{"SECRETO"'});assert.equal(res.status,400);await res.text();
  res=await fetch(url+'/api/pedidos',{method:'POST'});assert.equal(res.status,503);assert.deepEqual(await res.json(),{mensaje:'No se pudo procesar la solicitud'});
  assert.deepEqual(lines.map(l=>l.category),['authorization','validation','unexpected']);
  assert.equal(lines[0].level,'warning');assert.doesNotMatch(JSON.stringify(lines),/SECRETO|stack/);
});
test('la caída del barrido de reservas no expone mensajes de MongoDB', async t => {
  const lines=collect(t),service=require('../src/services/expiracionReservasService');
  t.mock.method(service,'procesar',async()=>{throw Object.assign(new Error('SECRETO mongodb://user:pass@host'),{name:'MongoNetworkError'});});
  const app=express();app.use(requestLog,(req,_res,next)=>{req.usuario={rol:'vendedor',_id:'fixture'};next();});
  app.get('/api/pedidos',require('../src/middlewares/expirarReservasMiddleware'));
  const url=await serve(t,app),res=await fetch(url+'/api/pedidos');
  assert.equal(res.status,503);assert.doesNotMatch(await res.text(),/SECRETO|mongodb/);assert.equal(lines[0].category,'database');
});
test('eventos de MongoDB se observan una sola vez y no imprimen el error', t => {
  const lines=collect(t),connection=new EventEmitter(),{observeDatabase}=require('../src/services/processDiagnostics');
  observeDatabase(connection);observeDatabase(connection);
  connection.emit('connected');connection.emit('error',new Error('SECRETO'));connection.emit('disconnected');
  assert.equal(lines.length,3);assert.doesNotMatch(JSON.stringify(lines),/SECRETO/);
});
for (const [event, trigger] of [['uncaught_exception',"setImmediate(()=>{throw new Error('SECRETO')})"],['unhandled_rejection',"Promise.reject(new Error('SECRETO'))"]]) {
  test('proceso fatal: '+event+' se registra sin secretos y termina', () => {
    const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>/^(SystemRoot|WINDIR|PATH|TEMP|TMP|COMSPEC|PATHEXT)$/i.test(k)));
    const code='require('+JSON.stringify(path.resolve(__dirname,'../src/services/processDiagnostics'))+').install();'+trigger;
    const child=spawnSync(process.execPath,['-e',code],{env,encoding:'utf8',timeout:5000,windowsHide:true});
    assert.ifError(child.error);assert.equal(child.status,1);assert.doesNotMatch(child.stderr,/SECRETO/);
    assert.equal(JSON.parse(child.stderr.trim()).event,event);
  });
}
test('correo conserva clasificación segura y el contexto de la solicitud', t => {
  const lines=collect(t),diag=require('../src/services/diagnosticoRecuperacion');
  const error=diag.marcar(Object.assign(new Error('SECRETO correo token'),{code:'EAUTH'}),'smtp_envio');
  log.context.run({requestId:'00000000-0000-4000-8000-000000000001'},()=>diag.registrar(error));
  assert.equal(lines.length,1);assert.equal(lines[0].component,'mail');assert.equal(lines[0].codigo,'EAUTH');
  assert.equal(lines[0].category,'autenticacion');assert.doesNotMatch(JSON.stringify(lines),/SECRETO/);
});
test('una desconexión externa queda aislada; trazas LIVE sin contenido de comentarios', async t => {
  const lines=collect(t);let instance;
  class Connector extends EventEmitter {constructor(){super();instance=this;}async connect(){return{roomId:'123'};}async disconnect(){}}
  const {TikTokLiveProvider}=require('../src/live/tiktokProvider');
  const p=new TikTokLiveProvider({handle:'fixture',vendedorId:'507f1f77bcf86cd799439101',liveId:'507f1f77bcf86cd799439102',authorize:()=>true,loadConnector:async()=>({VERSION:'0.2.2',TikTokLiveConnection:Connector})});
  await p.start();instance.emit('chat',{content:'SECRETO'});
  assert.deepEqual(lines.map(l=>l.etapa),['live_received','live_dropped']);
  assert.equal(lines[0].requestId,lines[1].requestId);assert.equal(lines[1].codigo,'LIVE_INVALID_EVENT');
  instance.emit('disconnected');assert.equal(p.status().state,'disconnected');assert.equal(lines.length,3);
  assert.equal(lines[2].event,'connection_lost');assert.doesNotMatch(JSON.stringify(lines),/fixture|SECRETO|"content"/);
  const app=express();app.get('/api/salud',createHealthHandler({connection:{readyState:1,db:{command:async()=>({ok:1})}}}));
  const url=await serve(t,app);assert.equal((await fetch(url+'/api/salud')).status,200);await p.stop();
});

test('la cola de correo conserva la correlación de cada solicitud y no cruza cuentas', async t => {
  const lines=collect(t), {crearCola}=require('../src/services/recoveryQueue');
  const queue=crearCola(async()=>{throw new Error('SECRETO');},{concurrency:1});
  log.context.run({requestId:'00000000-0000-4000-8000-000000000001'},()=>queue.encolar('uno@example.invalid'));
  log.context.run({requestId:'00000000-0000-4000-8000-000000000002'},()=>queue.encolar('dos@example.invalid'));
  await queue.esperarPendientes();
  assert.deepEqual(lines.map(l=>l.requestId),['00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002']);
  assert.doesNotMatch(JSON.stringify(lines),/SECRETO|example.invalid/);
});

test('un error del conector durante connect se registra una sola vez', async t => {
 const lines=collect(t);
 class Connector extends EventEmitter {async connect(){this.emit('error',new Error('SECRETO'));throw new Error('SECRETO');}async disconnect(){}}
 const {TikTokLiveProvider}=require('../src/live/tiktokProvider');
 const p=new TikTokLiveProvider({handle:'fixture',vendedorId:'507f1f77bcf86cd799439101',liveId:'507f1f77bcf86cd799439102',authorize:()=>true,loadConnector:async()=>({VERSION:'0.2.2',TikTokLiveConnection:Connector})});
 await assert.rejects(p.start());assert.equal(lines.length,1);assert.doesNotMatch(JSON.stringify(lines),/SECRETO/);
});
