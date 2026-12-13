const {test}=require('node:test'),assert=require('node:assert/strict'),{EventEmitter}=require('node:events');
const {TikTokLiveProvider,normalizeTikTok,stableId}=require('../src/live/tiktokProvider');
const context={handle:'cuenta_prueba',vendedorId:'507f1f77bcf86cd799439101',liveId:'507f1f77bcf86cd799439102'};
const eventContext={...context,roomId:'7190000000000000011',generation:'1',sequence:1,now:1000};
const raw={common:{msgId:7190000000000000012n},user:{id:7190000000000000013n,uniqueId:'nombre_prueba'},content:'Mío VT002'};
function fixture({allow=true,delay=false}={}){
 let instance,options,resolve,allowed=allow;
 class Connector extends EventEmitter{
 constructor(handle,opts){super();instance=this;options=opts;assert.equal(handle,context.handle);}
 connect(){return delay?new Promise(r=>resolve=r):Promise.resolve({roomId:eventContext.roomId});}
 async disconnect(){this.disconnected=true;}
 }
 const p=new TikTokLiveProvider({...context,authorize:()=>allowed,loadConnector:async()=>({VERSION:'0.2.2',TikTokLiveConnection:Connector})});
 return {p,instance:()=>instance,options:()=>options,resolve:()=>resolve({roomId:eventContext.roomId}),revoke:()=>allowed=false};
}
test('proveedor real apagado por defecto: no importa dependencia ni abre red',async()=>{
 let imported=0;const p=new TikTokLiveProvider({...context,loadConnector:async()=>{imported++;}});
 await assert.rejects(p.start(),{code:'REAL_PROVIDER_BLOCKED'});assert.equal(imported,0);assert.equal(p.status().ownershipVerified,false);assert.throws(()=>p.send(raw),{code:'CLIENT_EVENT_INJECTION_FORBIDDEN'});
});
test('IDs BigInt/string exactos: nunca redondear, sustituir por username ni aceptar IDs contradictorios',()=>{
 const e=normalizeTikTok('comment',raw,eventContext);assert.equal(e.sender.externalId,'7190000000000000013');assert.equal(e.id,eventContext.roomId+':7190000000000000012');assert.equal(e.sender.namespace,'webcast-user-id');assert.ok(Object.isFrozen(e)&&Object.isFrozen(e.sender));
 assert.equal(stableId(7190000000000000013),null);
 for(const user of [{uniqueId:'nombre_prueba'},{id:7190000000000000013},{id:'12',userId:'13'},{id:'0'}])assert.equal(normalizeTikTok('comment',{...raw,user},eventContext),null);
 assert.equal(normalizeTikTok('comment',{...raw,common:{msgId:0}},eventContext),null);
 assert.equal(normalizeTikTok('comment',{...raw,content:'a'.repeat(501)},eventContext),null);
});
test('normaliza estadísticas presentes sin inventar datos faltantes',()=>{
 assert.equal(normalizeTikTok('viewers',{},eventContext),null);assert.equal(normalizeTikTok('viewers',{msgId:'123',total:42n},eventContext).value,42);
 assert.equal(normalizeTikTok('like',{count:-1},eventContext),null);
});
test('conector mock: comentarios normalizados y sin forwarding de credenciales',async()=>{
 const f=fixture(),events=[];f.p.on('event',e=>events.push(e));await f.p.start();f.instance().emit('chat',raw);
 assert.equal(events.length,1);assert.equal(events[0].source,'TIKTOK_LIVE');assert.equal(events[0].context.vendedorId,context.vendedorId);
 assert.equal(f.options().reconnect,false);assert.equal(f.options().processInitialData,false);assert.equal(f.options().session,undefined);assert.equal(f.options().signApiKey,undefined);
 const old=f.instance();await f.p.stop();assert.equal(old.listenerCount('chat'),0);old.emit('chat',raw);assert.equal(events.length,1);
});
test('revocación temporal, cancelación y eventos tardíos no se procesan',async()=>{
 const f=fixture({delay:true}),events=[];f.p.on('event',e=>events.push(e));const opening=f.p.start();await Promise.resolve();await f.p.stop();f.resolve();await assert.rejects(opening);assert.equal(events.length,0);
 const g=fixture();g.p.on('event',e=>events.push(e));await g.p.start();g.revoke();g.instance().emit('chat',raw);assert.equal(events.length,0);await g.p.stop();
});
test('reconexión explícita limitada y cambio de sala no reutiliza contexto',async()=>{
 const f=fixture();await f.p.start();await f.p.stop();await f.p.start();await f.p.stop();await f.p.start();await f.p.stop();await assert.rejects(f.p.start(),{code:'RECONNECT_LIMIT'});
 let count=0;class Connector extends EventEmitter{connect(){return Promise.resolve({roomId:++count===1?'123':'456'});}disconnect(){}}
 const p=new TikTokLiveProvider({...context,authorize:()=>true,loadConnector:async()=>({VERSION:'0.2.2',TikTokLiveConnection:Connector})});await p.start();await p.stop();await assert.rejects(p.start(),{code:'ROOM_CHANGED_REQUIRES_NEW_CONTEXT'});
});
test('versión no revisada y errores no filtran detalles del proveedor',async()=>{
 const p=new TikTokLiveProvider({...context,authorize:()=>true,loadConnector:async()=>({VERSION:'other'})});await assert.rejects(p.start(),{code:'UNREVIEWED_CONNECTOR_VERSION'});
 const q=new TikTokLiveProvider({...context,authorize:()=>true,loadConnector:async()=>{throw new Error('private-cookie-token');}});await assert.rejects(q.start(),e=>e.message==='CONNECTION_FAILED');
});

test('Tokio instalado exacto: API importable y opciones seguras sin conectar',async()=>{const sdk=await import('@tokioapp/connector');assert.equal(require('@tokioapp/connector/package.json').version,'0.2.2');assert.equal(typeof sdk.TikTokLiveConnection,'function');const c=new sdk.TikTokLiveConnection('cuenta_prueba',{reconnect:false,processInitialData:false,logger:()=>{}});assert.equal(c.state,'idle');await c.disconnect();});

test('Euler opcional: clave solo en signer y errores de acceso sanitizados',async()=>{
 let key,options;
 class Signer{constructor(o){key=o.apiKey;}}
 class Connector extends EventEmitter{constructor(h,o){super();options=o;}connect(){throw Object.assign(new Error('private-url-token'),{code:'RATE_LIMITED'});}disconnect(){}}
 const p=new TikTokLiveProvider({...context,apiKey:'synthetic-key',authorize:()=>true,loadConnector:async()=>({VERSION:'0.2.2',TikTokLiveConnection:Connector,EulerSigner:Signer})});
 await assert.rejects(p.start(),{code:'RATE_LIMITED'});assert.equal(key,'synthetic-key');assert.ok(options.signer instanceof Signer);
 assert.equal(options.session,undefined);assert.equal(JSON.stringify(p.status()).includes('synthetic-key'),false);await p.stop();
});
