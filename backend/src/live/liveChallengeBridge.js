const Sender=require('../models/emisorExterno');
const {createChallengeService}=require('../services/identityChallengeService');
const {createIdentityService}=require('../services/externalIdentityService');
// Contrato interno; sin rutas montadas y sin activación del proveedor real en 7.7.
function createLiveChallengeBridge({provider,vendedorId,liveId,enabled=()=>false,validEvent=()=>true,source='TIKTOK_LIVE',platform='tiktok',namespace='webcast-user-id',
  authorizeEvent=async()=>{},findSender=key=>Sender.findOne(key),createChallenges=createChallengeService,createIdentity=createIdentityService,onResult=()=>{}}){
  const trusted=new WeakSet();let closed=false;let pending=Promise.resolve();let queued=0;
  const challenges=createChallenges({enabled,verifyEvent:async event=>{
    if(!trusted.has(event)||!validEvent(event)||closed||!enabled()||event.source!==source||event.context?.vendedorId!==vendedorId||event.context?.liveId!==liveId||event.sender?.platform!==platform||event.sender.namespace!==namespace) throw Object.assign(new Error('Evento no acreditado'),{status:403});
    return {code:event.content,vendedorId,liveId,roomId:event.context?.roomId,plataforma:event.sender.platform,namespace:event.sender.namespace,externalId:event.sender.externalId};
  }});
  const identity=createIdentity({enabled,verifySenderLink:challenges.verify});
  const receive=event=>{
    if(closed||!enabled()||event.type!=='comment'||!/^MIO-[a-f0-9]{32}$/.test(event.content||'')||!Object.isFrozen(event))return;
    // Serialización acotada por puente; nunca tratar el desafío como código comercial.
    if(queued>=20)return;queued++;
    pending=pending.catch(()=>{}).then(async()=>{
      if(closed||!enabled()){queued--;return;}
      trusted.add(event);
      try{
        await authorizeEvent(event);
        const verified=await challenges.verify(event);
        const sender=await findSender({_id:verified.senderId,vendedorId,liveId:verified.senderLiveId||liveId,plataforma:platform,namespace,externalId:verified.externalId});
        if(!sender)throw new Error('Emisor no disponible');
        await identity.linkSender(String(sender._id),vendedorId,event);
        onResult({linked:true});
      }catch{onResult({linked:false});}finally{trusted.delete(event);queued--;}
    });
  };
  provider.on('event',receive);
  return {isChallenge:content=>/^MIO-[a-f0-9]{32}$/.test(content||''),drain:()=>pending,close:()=>{closed=true;provider.removeListener('event',receive);}};
}
module.exports={createLiveChallengeBridge};
