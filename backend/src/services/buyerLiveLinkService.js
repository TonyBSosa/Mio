const mongoose=require('mongoose');
const Live=require('../models/lives'),Sender=require('../models/emisorExterno');
const {createChallengeService}=require('./identityChallengeService');
const deferred=require('./deferredBuyerLinkService');
const {experimentalFlags}=require('../config/experimentalFlags');
const fail=(status,mensaje)=>Object.assign(new Error(mensaje),{status,mensaje});
function createBuyerLiveLinkService({context,enabled=()=>experimentalFlags().BUYER_LINKING_MODE==='experimental'}={}){
 const challenges=createChallengeService({enabled});
 async function current(vendedorId){
  if(!enabled()||typeof context!=='function')throw fail(503,'Vinculación deshabilitada');
  if(!mongoose.isObjectIdOrHexString(vendedorId))throw fail(400,'Referencia inválida');
  const live=await Live.findOne({vendedorId,estado:'activo'});
  if(!live)return null;
  return {liveId:String(live._id),vendedorId,...await context(String(vendedorId),String(live._id))};
 }
 async function state(vendedorId,user,sessionId){
  if(!enabled())return {available:false,linked:false};
  const result=await deferred.locate(vendedorId,user,sessionId);
  try{const c=await current(vendedorId);if(c)return {...result,assistedReviewAvailable:!require('../config/liveObservationConfig').reservationsReady(),source:c.source,liveId:c.liveId,challengeAvailable:!result.linked&&!result.requiresTikTok};}
  catch(e){if(![409,503].includes(e.status))throw e;}
  return {...result,challengeAvailable:false};
 }
 async function issue(vendedorId,user,sessionId,body){
  const own=await deferred.oauthIdentity(user,sessionId);if(!own)throw fail(403,'Inicia sesión mediante TikTok para vincular tus compras');
  if(!body||Object.keys(body).length)throw fail(400,'No se aceptan usernames ni identificadores manuales');
  const status=await state(vendedorId,user,sessionId);if(status.linked)return {alreadyLinked:true,source:status.source};
  const c=await current(vendedorId);if(!c)throw fail(409,'Solicita revisión asistida a la tienda');
  if(require('../config/liveObservationConfig').reservationsReady()){
    const login=await require('../models/sesion').findById(sessionId);
    return {...await challenges.issue({usuarioId:user._id,identityId:own._id,liveContext:c,sessionId,credentialVersion:login?.credentialVersion}),source:c.source};
  }
  const candidates=await Sender.find({vendedorId:c.vendedorId,liveId:c.liveId,plataforma:c.platform,namespace:c.namespace,usernameObserved:own.username,status:'unlinked',usuarioId:null,revokedAt:null}).limit(2);
  if(candidates.length!==1)throw fail(409,'No hay un emisor único verificable. Solicita revisión asistida');
  return {...await challenges.issue({usuarioId:user._id,identityId:own._id,senderId:candidates[0]._id}),source:c.source};
 }
 return {state,issue,requestReview:deferred.requestReview};
}
module.exports={createBuyerLiveLinkService};
