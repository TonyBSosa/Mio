const { EventEmitter } = require('node:events');
const log = require('../services/operationalLog');
const failure = code => Object.assign(new Error(code), { code, status: 503 });
const stableId = value => {
  if (typeof value === 'number' && !Number.isSafeInteger(value)) return null;
  if (!['string', 'bigint', 'number'].includes(typeof value)) return null;
  const text = String(value);
  return /^[1-9][0-9]{0,39}$/.test(text) ? text : null;
};
function subject(user = {}) {
  const left = user.id === undefined ? null : stableId(user.id);
  const right = user.userId === undefined ? null : stableId(user.userId);
  if ((user.id !== undefined && !left) || (user.userId !== undefined && !right) || (left && right && left !== right)) return null;
  return left || right;
}
function normalizeTikTok(type, raw, { roomId, vendedorId, liveId, generation, sequence, now = Date.now() }) {
  if (!raw || typeof raw !== 'object' || !stableId(roomId)) return null;
  const eventId = stableId(raw.common?.msgId ?? raw.msgId ?? raw.eventId);
  if (type !== 'end' && !eventId) return null;
  const senderId = subject(raw.user);
  const content = raw.content ?? raw.comment;
  if (type === 'comment' && (!eventId || !senderId || typeof content !== 'string' || !content.trim() || content.length > 500)) return null;
  const username = raw.user?.uniqueId ?? raw.user?.displayId;
  const label = typeof username === 'string' && /^[a-zA-Z0-9_.]{1,80}$/.test(username) ? username : '';
  const value = type === 'like' ? raw.count ?? raw.likeCount : type === 'viewers' ? raw.total ?? raw.viewerCount : 1;
  const counter = typeof value === 'bigint' || typeof value === 'string' ? Number(value) : value;
  if (['like','viewers'].includes(type) && (!Number.isSafeInteger(counter) || counter < 0 || counter > 1e9)) return null;
  return Object.freeze({
    id: eventId ? roomId+':'+eventId : generation+':'+sequence,
    type, content: type === 'comment' ? content.trim() : '', username: label, nickname: label || 'Comprador de LIVE',
    sender: senderId ? Object.freeze({platform:'tiktok',namespace:'webcast-user-id',externalId:senderId}) : null,
    value: ['like','viewers'].includes(type) ? counter : 1, receivedAt:new Date(now).toISOString(),
    source:'TIKTOK_LIVE', context:Object.freeze({vendedorId,liveId,roomId,generation})
  });
}
// Tokio 0.2.2. El permiso de acceso externo del servidor falla cerrado por defecto.
// No copia código/dependencias de la POC ni pasa cookies/OAuth al firmador.
class TikTokLiveProvider extends EventEmitter {
  constructor({handle,vendedorId,liveId,authorize=()=>false,loadConnector=async()=>({...await import('@tokioapp/connector'),VERSION:require('@tokioapp/connector/package.json').version}),now=Date.now,apiKey=process.env.EULER_API_KEY}={}) {
    super();
    if(!/^[a-zA-Z0-9_.]{1,24}$/.test(handle||'') || ![vendedorId,liveId].every(v=>typeof v==='string'&&/^[a-f0-9]{24}$/i.test(v))) throw failure('INVALID_CONTEXT');
    Object.assign(this,{handle,vendedorId,liveId,authorize,loadConnector,now,apiKey});
    this.state='disconnected';this.generation=0;this.retries=0;this.connection=null;this.bindings=new WeakMap();this.sequence=0;this.expectedRoom=null;
  }
  status(){return {provider:'tiktok',state:this.state,retries:this.retries,handleConfigured:true,ownershipVerified:false,errorCode:this.errorCode||null};}
  permitted(){return this.authorize({handle:this.handle,vendedorId:this.vendedorId,liveId:this.liveId})===true;}
  detach(connection){for(const [name,fn] of this.bindings.get(connection)||[]) (connection.off || connection.removeListener).call(connection,name,fn);if(connection)this.bindings.delete(connection);}
  async start(){
    if(!this.permitted()) throw failure('REAL_PROVIDER_BLOCKED');
    if(['connecting','connected'].includes(this.state)) return this.status();
    if((this.attempts||0)>=3) throw failure('RECONNECT_LIMIT');
    this.attempts=(this.attempts||0)+1;this.retries=Math.max(0,this.attempts-1);this.state='connecting';this.errorCode=null;
    const generation=++this.generation;
    let reported=false;
    const report=event=>{if(reported)return;reported=true;require('../services/operationalLog').write('warning','integration',event,{category:'external'});};
    let connection;
    try {
      const sdk=await this.loadConnector();
      if(sdk.VERSION!=='0.2.2'||typeof sdk.TikTokLiveConnection!=='function') throw failure('UNREVIEWED_CONNECTOR_VERSION');
      if(!this.permitted() || generation!==this.generation) throw failure('REAL_PROVIDER_BLOCKED');
      connection=new sdk.TikTokLiveConnection(this.handle,{processInitialData:false,
        ...(this.apiKey ? {signer:new sdk.EulerSigner({apiKey:this.apiKey})} : {}),
        reconnect:false,requestTimeoutMs:15000,connectTimeoutMs:15000,signTimeoutMs:15000,logger:()=>{}});
      this.connection=connection;this.bindings.set(connection,[]);
      const receive=(type,raw)=>{
        const processEvent=()=>{
          if(type==='comment')log.liveStep('live_received');
          if(generation!==this.generation||this.state!=='connected'||!this.permitted()) {
            if(type==='comment')log.liveStep('live_dropped','rejected',{codigo:'LIVE_CONTEXT_CONFLICT'});
            return;
          }
          const event=normalizeTikTok(type,raw,{roomId:this.roomId,vendedorId:this.vendedorId,liveId:this.liveId,generation:String(generation),sequence:++this.sequence,now:this.now()});
          if(type==='comment')log.liveStep(event?'live_normalized':'live_dropped',event?'accepted':'rejected',event?{}:{codigo:'LIVE_INVALID_EVENT'});
          if(event) this.emit('event',event);
        };
        return type==='comment'?log.withLiveComment(processEvent):processEvent();
      };
      const listen=(name,fn)=>{connection.on(name,fn);this.bindings.get(connection).push([name,fn]);};
      for(const [name,type] of [['chat','comment'],['like','like'],['gift','gift'],['follow','follow'],['roomUser','viewers']])listen(name,d=>receive(type,d));
      listen('error',()=>{if(generation===this.generation){this.state='error';this.errorCode='CAPTURE_ERROR';report('connection_failed');void this.release(connection);}});
      listen('disconnected',()=>{if(generation===this.generation){this.state='disconnected';report('connection_lost');void this.release(connection);}});
      listen('streamEnd',()=>{if(generation===this.generation){receive('end',{});this.state='ended';void this.release(connection);}});
      const connected=await connection.connect();
      const roomId=stableId(connected?.roomId ?? connection.roomId);
      if(generation!==this.generation||!this.permitted()||this.state!=='connecting') throw failure('CONNECTION_CANCELLED');
      if(!roomId||(this.expectedRoom&&this.expectedRoom!==roomId)) throw failure('ROOM_CHANGED_REQUIRES_NEW_CONTEXT');
      this.roomId=roomId;this.expectedRoom=roomId;this.state='connected';
      return this.status();
    } catch(error) {
      if(generation===this.generation){this.state='error';this.errorCode=['UNREVIEWED_CONNECTOR_VERSION','ROOM_CHANGED_REQUIRES_NEW_CONTEXT','OFFLINE','ROOM_NOT_FOUND','RATE_LIMITED','PREMIUM_REQUIRED','SIGN_FAILED','TIMEOUT'].includes(error.code)?error.code:'CONNECTION_FAILED';}
      if(generation===this.generation && this.permitted()) report('connection_failed');
      await this.release(connection);throw failure(this.errorCode||'CONNECTION_CANCELLED');
    }
  }
  async release(connection){this.detach(connection);if(this.connection===connection)this.connection=null;try{await connection?.disconnect();}catch{ /* No emitir mensajes del proveedor ni credenciales. */ }}
  async stop(){++this.generation;this.state='disconnected';const c=this.connection;this.connection=null;await this.release(c);}
  send(){throw failure('CLIENT_EVENT_INJECTION_FORBIDDEN');}
}
module.exports={TikTokLiveProvider,normalizeTikTok,stableId};
