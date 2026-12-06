const User = require('../models/users');
const Session = require('../models/sesion');
const Identity = require('../models/identidadExterna');
const credentials = require('../services/credentialService');
const beta = require('../config/renderBetaConfig');
const settings = require('../config/liveObservationConfig');
const fail = () => Object.assign(new Error('Inicia sesión con la cuenta TikTok vinculada del vendedor'),{status:403});
const validId = value => /^[a-f0-9]{24}$/i.test(String(value || ''));
async function resolve(actor, { session } = {}) {
  if (!settings.access() || actor?.rol !== 'vendedor' || !validId(actor._id) || !validId(actor.liveSessionId)) throw fail();
  const user = await User.findById(actor._id).session(session || null);
  if (!credentials.vigente(user) || !beta.accountAllowed(user) || !require('../services/accountRoles').hasRole(user,'vendedor')) throw fail();
  const login = await Session.findOne({_id:actor.liveSessionId,usuarioId:user._id,
    credentialVersion:credentials.version(user),expiresAt:{$gt:new Date()}}).session(session || null);
  if (!login?.externalIdentityId || (login.activeRole || user.rol) !== 'vendedor') throw fail();
  const identity = await Identity.findOne({_id:login.externalIdentityId,usuarioId:user._id,
    ...beta.identityScope(),proveedor:'tiktok',status:'verified',revokedAt:null,
    verificationMethod:'provider_verified',revision:login.identityRevision}).session(session || null);
  if (!identity) throw fail();
  if (session?.inTransaction?.() && settings.reservationsReady()) {
    // Conflicto transaccional frente a logout, administración o revocación concurrentes.
    const lockedUser=await User.updateOne(credentials.filtroVersion(user),{$inc:{accountGuard:1}},{session});
    const lockedSession=await Session.updateOne({_id:login._id,usuarioId:user._id,
      credentialVersion:credentials.version(user),externalIdentityId:identity._id,
      identityRevision:identity.revision,expiresAt:{$gt:new Date()}},{$inc:{accountGuard:1}},{session});
    const lockedIdentity=await Identity.updateOne({_id:identity._id,usuarioId:user._id,
      ...beta.identityScope(),status:'verified',revokedAt:null,revision:identity.revision},{$inc:{linkGuard:1}},{session});
    if ([lockedUser,lockedSession,lockedIdentity].some(r=>r.matchedCount!==1)) throw fail();
  }
  return { usuarioId:String(user._id),sid:String(login._id),cv:credentials.version(user),rol:'vendedor',
    purpose:'live-profile',identityId:String(identity._id),identityRevision:identity.revision,
    handle:typeof identity.username === 'string' && /^[a-zA-Z0-9_.]{1,24}$/.test(identity.username) ? identity.username : null };
}
function profileAuthorization(config, enabled) {
  const adapter = new (require('../services/tiktokLoginAdapter').TikTokLogin)({...config,scopes:['user.info.basic','user.info.profile']});
  const current = () => enabled() && settings.access();
  return { adapter,
    context: req => resolve({_id:req.usuario._id,rol:req.usuario.rol,liveSessionId:req.sesionId}),
    authenticate: async assertion => { if (!current()) throw fail(); return adapter.finish(assertion); },
    complete: async (claim, context) => {
      if (!current()) throw fail();
      return require('mongoose').connection.transaction(async session => {
        const actor={_id:context.usuarioId,rol:context.rol,liveSessionId:context.sid};
        const latest=await resolve(actor,{session});
        if (latest.identityId!==context.identityId || latest.identityRevision!==context.identityRevision || latest.cv!==context.cv ||
            claim.provenance!=='tiktok-oauth' || claim.clientKey!==config.clientKey ||
            typeof claim.openId!=='string' || !claim.openId || claim.openId.length>512 ||
            typeof claim.username!=='string' || !/^[a-zA-Z0-9_.]{1,24}$/.test(claim.username)) throw fail();
        // Guardas de escritura: serializan revocación, sesión, credenciales y administración.
        const user=await User.updateOne(credentials.filtroVersion({_id:context.usuarioId,credentialVersion:context.cv}),
          {$inc:{accountGuard:1}},{session});
        const login=await Session.updateOne({_id:context.sid,usuarioId:context.usuarioId,credentialVersion:context.cv,
          externalIdentityId:context.identityId,identityRevision:context.identityRevision,expiresAt:{$gt:new Date()}},
          {$inc:{accountGuard:1}},{session});
        const identity=await Identity.findOne({_id:context.identityId,usuarioId:context.usuarioId,
          proveedor:'tiktok',namespace:config.clientKey,openId:claim.openId,status:'verified',revokedAt:null,
          revision:context.identityRevision}).select('+unionId').session(session);
        if (user.matchedCount!==1 || login.matchedCount!==1 || !identity) throw fail();
        if (identity.unionId && claim.unionId && (identity.unionId!==claim.unionId || identity.unionNamespace!==claim.developer)) throw fail();
        if (identity.username && identity.username!==claim.username) identity.usernameHistory.push({username:identity.username,observedAt:identity.verifiedAt});
        identity.username=claim.username;identity.verifiedAt=new Date();identity.linkGuard=(identity.linkGuard||0)+1;
        await identity.save({session});
        await require('../models/auditoriaIdentidad').create([{action:'identity_observed',targetId:identity._id,
          usuarioId:context.usuarioId,method:'provider_verified',evidenceReference:require('node:crypto').randomUUID(),at:new Date()}],{session});
        if (!current()) throw fail();
        return {profileAuthorized:true};
      },{writeConcern:{w:'majority'}});
    }
  };
}
module.exports = { resolve, profileAuthorization };
