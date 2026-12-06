const {randomBytes,createHash,randomUUID}=require('node:crypto');
const Challenge=require('../models/desafioIdentidad'),Identity=require('../models/identidadExterna'),Sender=require('../models/emisorExterno');
const hash=v=>createHash('sha256').update(v).digest('hex');
const fail=()=>Object.assign(new Error('Desafío inválido o fuera de contexto'),{status:403});
// Contrato interno preparado. Sin rutas ni conector Webcast instalado en 7.6.
function createChallengeService({enabled=()=>false,verifyEvent}={}){
  const gate=()=>{if(!enabled()) throw fail();};
  async function issue({usuarioId,identityId,senderId,liveContext,sessionId,credentialVersion}){
    gate();
    const identity=await Identity.findOne({_id:identityId,usuarioId,proveedor:'tiktok',status:'verified',revokedAt:null});
    if(liveContext){
      if(!require('../config/liveObservationConfig').reservationsReady() || !identity || !sessionId || liveContext.source!=='TIKTOK_LIVE')throw fail();
      const code='MIO-'+randomBytes(16).toString('hex');
      const challenge=await Challenge.create({usuarioId,identityId,identityRevision:identity.revision,
        vendedorId:liveContext.vendedorId,liveId:liveContext.liveId,roomId:liveContext.roomId,sessionId,credentialVersion,
        hash:hash(code),expiresAt:new Date(Date.now()+180000)});
      return {id:String(challenge._id),code,expiresAt:challenge.expiresAt};
    }
    const sender=await Sender.findById(senderId);
    if(!identity||!sender||sender.status==='revoked') throw fail();
    if(sender.status==='linked'){
      if(String(sender.usuarioId)!==String(usuarioId)) throw fail();
      return {alreadyLinked:true};
    }
    const code='MIO-'+randomBytes(16).toString('hex');
    const challenge=await Challenge.create({usuarioId,identityId,identityRevision:identity.revision,senderId,
      senderRevision:sender.revision,hash:hash(code),expiresAt:new Date(Date.now()+180000)});
    return {id:String(challenge._id),code,expiresAt:challenge.expiresAt};
  }
  async function verify(assertion){
    gate(); if(typeof verifyEvent!=='function') throw fail();
    // Solo el adaptador de servidor futuro puede afirmar que se observó el evento.
    const event=await verifyEvent(assertion);
    if(!event||typeof event.code!=='string'||!/^MIO-[a-f0-9]{32}$/.test(event.code)) throw fail();
    const c=await Challenge.findOne({hash:hash(event.code),expiresAt:{$gt:new Date()}}).select('+hash');
    if(!c) throw fail();
    if(c.liveId && (String(c.vendedorId)!==event.vendedorId || String(c.liveId)!==event.liveId || c.roomId!==event.roomId || !require('../config/liveObservationConfig').reservationsReady()))throw fail();
    // La prueba ocurre en la sala actual; recupera el mismo sujeto estable de un LIVE anterior.
    const sender=await Sender.findOne({...(!c.liveId?{_id:c.senderId,revision:c.senderRevision,liveId:event.liveId}:{}),vendedorId:event.vendedorId,
      plataforma:event.plataforma,namespace:event.namespace,externalId:event.externalId,status:'unlinked',revokedAt:null}).sort({updatedAt:-1}).select('+externalId');
    if(!sender||sender.status!=='unlinked') throw fail();
    return {senderId:sender._id,senderLiveId:sender.liveId,vendedorId:sender.vendedorId,usuarioId:c.usuarioId,plataforma:sender.plataforma,
      namespace:sender.namespace,externalId:sender.externalId,
      evidence:{method:'verified_challenge',reference:randomUUID(),verifiedAt:new Date()},
      challenge:{id:c._id,hash:c.hash,identityId:c.identityId,identityRevision:c.identityRevision,senderRevision:sender.revision,sessionId:c.sessionId,credentialVersion:c.credentialVersion,liveId:c.liveId}};
  }
  return {issue,verify};
}
async function consumeChallenge(c,{session,sender,usuarioId}){
  if(sender.revision!==c.senderRevision) throw fail();
  if(c.liveId){
    if(!require('../config/liveObservationConfig').reservationsReady())throw fail();
    const cred=require('./credentialService');
    const u=await require('../models/users').findById(usuarioId).session(session);
    if(!cred.vigente(u)||!require('./accountRoles').hasRole(u,'cliente')||!require('../config/renderBetaConfig').accountAllowed(u)||cred.version(u)!==(c.credentialVersion??null))throw fail();
    const user=await require('../models/users').updateOne(cred.filtroVersion(u),{$inc:{accountGuard:1}},{session});
    const login=await require('../models/sesion').updateOne({_id:c.sessionId,usuarioId,credentialVersion:c.credentialVersion??null,
      externalIdentityId:c.identityId,identityRevision:c.identityRevision,$or:[{activeRole:'cliente'},{activeRole:null}],expiresAt:{$gt:new Date()}},{$inc:{accountGuard:1}},{session});
    if(user.matchedCount!==1||login.matchedCount!==1)throw fail();
  }
  const identity=await Identity.updateOne({_id:c.identityId,usuarioId,status:'verified',revokedAt:null,revision:c.identityRevision},{$inc:{linkGuard:1}},{session});
  if(identity.matchedCount!==1) throw fail();
  const consumed=await Challenge.findOneAndDelete({_id:c.id,hash:c.hash,identityId:c.identityId,usuarioId,
    ...(c.liveId?{liveId:c.liveId,sessionId:c.sessionId}:{senderId:sender._id,senderRevision:sender.revision}),expiresAt:{$gt:new Date()}},{session});
  if(!consumed) throw fail();
}
module.exports={createChallengeService,consumeChallenge};
