const mongoose=require('mongoose');
const Identity=require('../models/identidadExterna'),Session=require('../models/sesion');
const Sender=require('../models/emisorExterno'),Owner=require('../models/titularEmisor');
const Request=require('../models/solicitudApartado'),Claim=require('../models/reclamacionReserva');
const {experimentalFlags}=require('../config/experimentalFlags');
const fail=(status,message)=>Object.assign(new Error(message),{status});
const verifiedMethods=['verified_challenge','manual_verified','known_stable_subject'];
const betaLive=()=>require('../config/liveObservationConfig').reservationsReady();
const enabled=()=>betaLive() || experimentalFlags().BUYER_LINKING_MODE==='experimental' && require('./reservasPruebaPolicy').esEntornoPruebasAislado();
async function oauthIdentity(user,sessionId){
 if(user?.rol!=='cliente')throw fail(403,'Solo compradores');
 const s=await Session.findOne({_id:sessionId,usuarioId:user._id,expiresAt:{$gt:new Date()}});
 if(!s?.externalIdentityId)return null;
 if(betaLive()){const u=await require('../models/users').findById(user._id);if(!require('./credentialService').vigente(u)||!require('../config/renderBetaConfig').accountAllowed(u)||(s.credentialVersion??null)!==require('./credentialService').version(u)||(s.activeRole||u.rol)!=='cliente')return null;}
 return Identity.findOne({_id:s.externalIdentityId,usuarioId:user._id,...require('../config/renderBetaConfig').identityScope(),proveedor:'tiktok',status:'verified',revokedAt:null,revision:s.identityRevision});
}
async function locate(vendedorId,user,sessionId){
 if(!enabled())return {available:false,linked:false};
 if(!mongoose.isObjectIdOrHexString(vendedorId))throw fail(400,'Referencia inválida');
 const identity=await oauthIdentity(user,sessionId);
 if(!identity)return {available:true,requiresTikTok:true,linked:false};
 if(!await require('../models/users').exists({_id:vendedorId,...require('./accountRoles').roleFilter('vendedor'),estado:'activo',deletedAt:null}))return {available:false,linked:false};
 if(!betaLive())await Claim.createIndexes();
 return mongoose.connection.transaction(async session=>{
  // Serializa cambios/revocación de la identidad y búsquedas simultáneas.
  const own=await Identity.findOneAndUpdate({_id:identity._id,status:'verified',revokedAt:null,revision:identity.revision},{$inc:{linkGuard:1}},{session,returnDocument:'after'});
  if(!own)throw fail(409,'La identidad cambió');
  const senders=await Sender.find({vendedorId,status:{$ne:'revoked'},revokedAt:null}).select('+externalId').limit(201).session(session);
  if(senders.length>200)throw fail(503,'Demasiados contextos para recuperar automáticamente');
  // Una prueba anterior del MISMO identificador estable permite reutilizar titularidad,
  // incluso tras el plazo inicial. Nunca se crea Owner a partir de un username.
  for(const s of senders.filter(s=>s.status==='unlinked'&&!s.usuarioId)){
   const key={plataforma:s.plataforma,namespace:s.namespace,externalId:s.externalId};
   const owner=await Owner.findOne({...key,usuarioId:user._id}).session(session);
   if(!owner)continue;
   const witness=await Sender.exists({...key,usuarioId:user._id,status:'linked',revokedAt:null,'evidence.method':{$in:verifiedMethods}}).session(session);
   if(!witness)continue;
   const locked=await Sender.updateOne({_id:witness._id,status:'linked',revokedAt:null,usuarioId:user._id},{$inc:{revision:1}},{session});if(locked.matchedCount!==1)throw fail(409,'La asociación previa cambió');
   await Owner.updateOne({_id:owner._id,usuarioId:user._id},{$set:{updatedAt:new Date()}},{session});
   s.usuarioId=user._id;s.status='linked';s.evidence={method:'known_stable_subject',confidence:'verified',reference:String(owner._id),verifiedAt:new Date()};s.revision++;await s.save({session});
  }
  const linked=senders.some(s=>s.status==='linked'&&String(s.usuarioId)===String(user._id)&&verifiedMethods.includes(s.evidence?.method));
  const now=new Date();let provisional=false;
  const candidates=senders.filter(s=>s.status==='unlinked'&&!s.usuarioId&&s.usernameObserved===own.username);
  // Username reutilizado/conocido por otra identidad: no siquiera crear candidato.
  const conflict=await Identity.exists({_id:{$ne:own._id},proveedor:'tiktok',$or:[{username:own.username},{'usernameHistory.username':own.username}]}).session(session);
  if(!conflict && own.username)for(const s of candidates){
   const reservedOwner=await Owner.exists({plataforma:s.plataforma,namespace:s.namespace,externalId:s.externalId,usuarioId:{$ne:user._id}}).session(session);
   if(reservedOwner)continue;
   const rows=await Request.find({emisorId:s._id,vendedorId,liveId:s.liveId,usernameObservado:own.username,estado:'confirmada',venceEn:{$gt:now},reclamableHasta:{$gt:now}}).limit(101).session(session);
   if(rows.length>100)throw fail(503,'Demasiadas reservas');
   for(const r of rows){
    await Claim.updateOne({identityId:own._id,reservaId:r._id},{$setOnInsert:{usuarioId:user._id,emisorId:s._id,vendedorId,liveId:s.liveId,usernameAutenticado:own.username,locatedAt:now,estado:'provisional',method:'oauth_username_recent',confidence:'provisional'}},{session,upsert:true});
    const located=await Claim.findOne({identityId:own._id,reservaId:r._id}).session(session);
    if(['provisional','revision'].includes(located?.estado))provisional=true;
   }
  }
  // Solo estado genérico. Ni IDs, cantidades, productos, precios o nombres de terceros.
  return {available:true,requiresTikTok:false,linked,provisional,requiresReview:provisional};
 });
}
async function requestReview(vendedorId,user,sessionId){
 if(!enabled())throw fail(503,'Vinculación deshabilitada');
 const own=await oauthIdentity(user,sessionId);if(!own)throw fail(403,'Inicia sesión mediante TikTok');
 if(!mongoose.isObjectIdOrHexString(vendedorId))throw fail(400,'Referencia inválida');
 // También admite revisión tras vencer la ventana: el vendedor deberá verificar
 // independientemente. No revela si existen coincidencias ni libera inventario.
 await locate(vendedorId,user,sessionId);
 const senders=await Sender.find({vendedorId,status:'unlinked',usuarioId:null,revokedAt:null,usernameObserved:{$in:[own.username,...own.usernameHistory.map(h=>h.username)].filter(Boolean)}}).limit(100);
 for(const sender of senders){
  const rows=await Request.find({emisorId:sender._id,vendedorId,liveId:sender.liveId,estado:'confirmada',venceEn:{$gt:new Date()}}).limit(100);
  for(const r of rows)await Claim.updateOne({identityId:own._id,reservaId:r._id},{$setOnInsert:{usuarioId:user._id,emisorId:sender._id,vendedorId,liveId:sender.liveId,usernameAutenticado:own.username,locatedAt:new Date(),method:'assisted_request',confidence:'provisional'},$set:{estado:'revision'}},{upsert:true});
 }
 await Claim.updateMany({vendedorId,identityId:own._id,estado:'provisional'},{$set:{estado:'revision'}});
 return {requested:true,mensaje:'Solicita revisión a la tienda. No se ha autorizado ninguna reserva.'};
}
async function reviewClaim(vendedor,liveId,claimId,body){
 if(!enabled())throw fail(503,'Vinculación deshabilitada');
 if(vendedor?.rol!=='vendedor')throw fail(403,'Solo vendedores');
 if(!mongoose.isObjectIdOrHexString(claimId)||!body||!['aprobar','rechazar'].includes(body.accion)||Object.keys(body).some(k=>!['accion','verificacionIndependiente','evidencia'].includes(k)))throw fail(400,'Revisión inválida');
 const claim=await Claim.findOne({_id:claimId,vendedorId:vendedor._id,liveId,estado:'revision'});
 if(!claim)throw fail(404,'Revisión no disponible');
 if(body.accion==='rechazar'){await Claim.updateOne({_id:claim._id,estado:'revision'},{$set:{estado:'rechazada',revisadaEn:new Date()}});return;}
 if(body.verificacionIndependiente!==true||typeof body.evidencia!=='string'||body.evidencia.trim().length<20||body.evidencia.length>500)throw fail(400,'Registra una verificación independiente del username');
 const sender=await Sender.findOne({_id:claim.emisorId,vendedorId:vendedor._id,liveId}).select('+externalId');
 const identity=await Identity.findOne({_id:claim.identityId,usuarioId:claim.usuarioId,status:'verified',revokedAt:null});
 const reservation=await Request.exists({_id:claim.reservaId,emisorId:claim.emisorId,vendedorId:vendedor._id,liveId,estado:'confirmada',venceEn:{$gt:new Date()}});
 if(!sender||!identity||!reservation)throw fail(409,'Contexto o reserva ya no vigente');
 const proof={senderId:sender._id,vendedorId:vendedor._id,usuarioId:claim.usuarioId,externalId:sender.externalId,plataforma:sender.plataforma,namespace:sender.namespace,evidence:{method:'manual_verified',reference:require('node:crypto').randomUUID(),verifiedAt:new Date()}};
 // El vendedor atesta evidencia independiente. Se reutilizan guardas globales,
 // contradicciones y auditoría de identidad; nunca se convierte un match en prueba.
 const identities=require('./externalIdentityService').createIdentityService({enabled,verifySenderLink:async()=>proof});
 await identities.linkSender(sender.id,vendedor.id,{});
 await Claim.updateOne({_id:claim.id},{$set:{estado:'resuelta',revisadaEn:new Date(),reviewEvidence:body.evidencia.trim()}});
}
module.exports={locate,oauthIdentity,requestReview,reviewClaim,verifiedMethods};
