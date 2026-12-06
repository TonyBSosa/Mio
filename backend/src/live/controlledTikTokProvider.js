const {EventEmitter}=require('node:events');
const {normalizeTikTok,stableId}=require('./tiktokProvider');
// Sustituye solo el transporte externo por eventos de protocolo de la demostración.
// Namespace y procedencia distintos: nunca acredita un Webcast real.
class ControlledTikTokProvider extends EventEmitter {
  constructor({vendedorId,liveId,roomId='7700000000000000001'}){super();Object.assign(this,{vendedorId,liveId,roomId});this.state='disconnected';this.generation=0;this.retries=0;}
  status(){return {provider:'controlled',state:this.state,retries:this.retries,ownershipVerified:false};}
  start(){if(this.state==='connected')return this.status();if(this.generation>=3)throw Object.assign(new Error('Límite de reconexiones controladas'),{status:429});this.retries=this.generation++;this.state='connected';return this.status();}
  stop(){this.state='disconnected';this.removeAllListeners();}
  inject(raw){
    if(this.state!=='connected')throw Object.assign(new Error('Conecta los eventos controlados primero'),{status:409});
    if(!raw||Object.keys(raw).some(k=>!['id','userId','username','content','type','value'].includes(k)))throw Object.assign(new Error('Evento controlado inválido'),{status:400});
    const type=raw.type||'comment';if(!['comment','like','viewers','end'].includes(type)||!stableId(raw.id)||!stableId(raw.userId)||typeof raw.username!=='string'||!/^[-a-zA-Z0-9_.]{1,80}$/.test(raw.username))throw Object.assign(new Error('Identificadores controlados inválidos'),{status:400});
    const e=normalizeTikTok(type,{common:{msgId:raw.id},user:{userId:raw.userId,displayId:raw.username},content:raw.content,count:raw.value,total:raw.value},{roomId:this.roomId,vendedorId:this.vendedorId,liveId:this.liveId,generation:String(this.generation),sequence:0});
    if(!e)throw Object.assign(new Error('Evento de protocolo inválido'),{status:400});
    const event=Object.freeze({...e,source:'TIKTOK_CONTROLLED',sender:Object.freeze({...e.sender,platform:'controlled',namespace:'webcast-controlled'})});
    this.emit('event',event);return event;
  }
  send(){throw Object.assign(new Error('Usa únicamente el canal controlado privado'),{status:400});}
}
module.exports={ControlledTikTokProvider};
