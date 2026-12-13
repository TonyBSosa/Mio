const mongoose = require('mongoose');
const User = require('../models/users');
const Identity = require('../models/identidadExterna');
const Sender = require('../models/emisorExterno');
const Owner = require('../models/titularEmisor');
const Audit = require('../models/auditoriaIdentidad');
const Live = require('../models/lives');
const credenciales = require('./credentialService');
const { generarToken } = require('./sessionService');
const fail = (status, mensaje) => Object.assign(new Error(mensaje), { status, mensaje });
const text = (v, max = 200) => {
  if (typeof v !== 'string' || !v.trim() || v !== v.trim() || v.length > max || /[\x00-\x1f]/.test(v))
    throw fail(400, 'Contrato de identidad invalido');
  return v;
};
const id = v => {
  if (!mongoose.isObjectIdOrHexString(v)) throw fail(400, 'Referencia invalida');
  return String(v);
};
const evidence = p => {
  if (!p || !['provider_verified', 'verified_challenge', 'manual_verified'].includes(p.method) ||
      !/^[a-f0-9-]{36}$/.test(p.reference || '') ||
      !Number.isFinite(+new Date(p.verifiedAt)) || Math.abs(Date.now() - +new Date(p.verifiedAt)) > 300000)
    throw fail(403, 'Evidencia de verificacion requerida');
  return { method: p.method, reference: p.reference, verifiedAt: new Date(p.verifiedAt) };
};
async function transaction(fn) {
  try { return await mongoose.connection.transaction(fn, { writeConcern: { w: 'majority' } }); }
  catch (e) { if (e.code === 11000) throw fail(409, 'Identidad duplicada o contradictoria'); throw e; }
}
async function seller(actorId, session) {
  if (!await User.exists({ _id: id(actorId), ...require('./accountRoles').roleFilter('vendedor'), estado: 'activo', deletedAt: null }).session(session))
    throw fail(403, 'Vendedor no autorizado');
}
const audit = (data, session) => Audit.create([{ ...data, at: new Date() }], { session });

/** Contrato interno sin rutas. Los verificadores son adaptadores de confianza del
 * servidor; nunca callbacks, claims ni booleanos enviados por el navegador.
 * No hay adaptador OAuth ni verificador de desafíos instalado en 7.1.
 * enabled falla cerrado por defecto y no depende de datos del solicitante. */
function createIdentityService({ enabled = () => false, verifyLoginAssertion, verifySenderLink, buyerOnly = false, allowedRoles } = {}) {
  const gate = () => { if (enabled() !== true) throw fail(503, 'Identidad experimental deshabilitada'); };
  const preparedLogins = new WeakSet();
  const restrictedRoles = allowedRoles || (buyerOnly ? ['cliente'] : null);
  function assertAccount(user, requestedRole) {
    if (!require('../config/renderBetaConfig').accountAllowed(user))
      throw fail(403, 'Cuenta fuera de las pruebas autorizadas');
    if (restrictedRoles && (!restrictedRoles.includes(user.rol) || require('./accountRoles').roles(user).some(r => r !== user.rol)))
      throw fail(403, 'TikTok requiere una cuenta separada de comprador o vendedor');
    if (requestedRole && user.rol !== requestedRole)
      throw fail(409, 'TikTok ya pertenece a una cuenta de otro tipo');
  }
  function verifiedProfile(claim) {
    if (!claim.tiktokProfile) return undefined;
    const profile = { displayName: text(claim.tiktokProfile.displayName, 200), observedAt: new Date() };
    if (claim.tiktokProfile.avatarUrl) {
      const avatar = new URL(text(claim.tiktokProfile.avatarUrl, 2048));
      if (avatar.protocol !== 'https:' || avatar.username || avatar.password) throw fail(400, 'Perfil inválido');
      profile.avatarUrl = avatar.href;
    }
    return profile;
  }
  async function authenticate(assertion, registration) {
    gate();
    if (typeof verifyLoginAssertion !== 'function') throw fail(503, 'Proveedor no configurado');
    const claim = await verifyLoginAssertion(assertion);
    return authenticateClaim(claim, registration);
  }
  async function authenticateClaim(claim, registration) {
    gate();
    const requestedRole = registration?.rol;
    if (requestedRole !== undefined && !(restrictedRoles || ['cliente']).includes(requestedRole))
      throw fail(400, 'Tipo de cuenta OAuth inválido');
    const proof = evidence(claim?.evidence);
    if (proof.method !== 'provider_verified') throw fail(403, 'Proveedor no verificado');
    const key = { proveedor: text(claim.proveedor, 48), namespace: text(claim.namespace), openId: text(claim.openId, 512) };
    // Nunca aceptar un usuario destino, rol, correo o nickname como instrucción de asociación.
    if (claim.usuarioId || claim.rol) throw fail(403, 'Asociacion de cuenta no autorizada');
    const username = claim.username === undefined ? undefined : text(claim.username);
    const profile = verifiedProfile(claim);
    if (claim.unionNamespace !== undefined && claim.unionId === undefined) throw fail(400, 'Union ID incompleto');
    const union = claim.unionId === undefined ? {} : {
      unionId: text(claim.unionId, 512), unionNamespace: text(claim.unionNamespace),
    };
    const identity = await transaction(async session => {
      let identity = await Identity.findOne(key).select('+openId +unionId').session(session);
      if (identity) {
        if (identity.status !== 'verified' || identity.revokedAt) throw fail(403, 'Identidad revocada');
        if (union.unionId && identity.unionId &&
            (union.unionId !== identity.unionId || union.unionNamespace !== identity.unionNamespace))
          throw fail(409, 'Union ID contradictorio');
        const user = await User.findById(identity.usuarioId).session(session);
        if (!credenciales.vigente(user)) throw fail(403, 'Cuenta no disponible');
        assertAccount(user, requestedRole);
        if (profile) {
          const updated = await User.updateOne(credenciales.filtroVersion(user), { $set: { tiktokProfile: profile,
            ...(user.authenticationMode === 'external' ? { nombre: profile.displayName } : {}) } }, { session });
          if (updated.matchedCount !== 1) throw fail(409, 'La cuenta cambió');
        }
        if (username !== undefined && username !== identity.username) {
          // Historial solo del username verificado por el proveedor, nunca de candidatos.
          if (identity.username) identity.usernameHistory.push({ username: identity.username, observedAt: identity.verifiedAt });
          identity.username = username;
        }
        if (union.unionId && !identity.unionId) Object.assign(identity, union);
        identity.verifiedAt = proof.verifiedAt;
        await identity.save({ session });
        await audit({ action: 'identity_observed', targetId: identity._id, usuarioId: user._id,
          method: proof.method, evidenceReference: proof.reference }, session);
      } else {
        // Union ID puede señalar una cuenta existente en otra app. No fusionar: revisión futura.
        if (union.unionId && await Identity.exists({ proveedor: key.proveedor, ...union }).session(session))
          throw fail(409, 'Union ID ya registrado; se requiere flujo de vinculacion');
        if (restrictedRoles && !registration?.legalAcceptance) throw fail(400, 'Aceptación de términos requerida');
        const [user] = await User.create([{ nombre: text(claim.nombre || username || 'Comprador'),
          authenticationMode: 'external', rol: requestedRole || 'cliente', credentialVersion: credenciales.nuevaVersion(),
          ...(profile ? { tiktokProfile: profile } : {}),
          ...(registration?.legalAcceptance ? { legalAcceptance: registration.legalAcceptance } : {}) }], { session });
        [identity] = await Identity.create([{ ...key, ...union, usuarioId: user._id, username,
          linkedAt: new Date(), verifiedAt: proof.verifiedAt, verificationMethod: proof.method,
          status: 'verified' }], { session });
        await audit({ action: 'identity_linked', targetId: identity._id, usuarioId: user._id,
          method: proof.method, evidenceReference: proof.reference }, session);
      }
      gate(); return identity;
    });
    const user = await User.findById(identity.usuarioId);
    if (!credenciales.vigente(user)) throw fail(403, 'Cuenta no disponible');
    assertAccount(user, requestedRole); gate();
    const token = await generarToken(user, identity);
    if (!token) throw fail(401, 'Sesion no disponible');
    // Mismo sobre de autenticación que login local; guardarSesion no necesita otro formato.
    return { ...user.toJSON(), token };
  }
  async function prepareLink(assertion) {
    gate();
    if (typeof verifyLoginAssertion !== 'function') throw fail(503, 'Proveedor no configurado');
    return verifyLoginAssertion(assertion);
  }
  async function prepareLogin(assertion) {
    const claim = await prepareLink(assertion); gate();
    evidence(claim?.evidence); preparedLogins.add(claim); return claim;
  }
  async function completeLogin(claim, registration) {
    gate();
    if (!claim || !preparedLogins.delete(claim)) throw fail(403, 'Prueba de login inválida o consumida');
    return authenticateClaim(claim, registration);
  }
  async function linkAccount(claim, context) {
    gate();
    const proof = evidence(claim?.evidence);
    if (proof.method !== 'provider_verified' || claim.proveedor !== 'tiktok' || claim.usuarioId || claim.rol)
      throw fail(403, 'Proveedor no verificado');
    const key = { proveedor: 'tiktok', namespace: text(claim.namespace), openId: text(claim.openId, 512) };
    const union = claim.unionId === undefined ? {} : { unionId: text(claim.unionId, 512), unionNamespace: text(claim.unionNamespace) };
    return transaction(async session => {
      // Guarda de escritura: serializa con baja, credenciales y administración.
      const user = await User.findOneAndUpdate({ _id: id(context.usuarioId), estado: 'activo', deletedAt: null,
        authenticationMode: { $ne: 'external' }, credentialVersion: context.cv },
        { $inc: { accountGuard: 1 } }, { session, returnDocument: 'after' });
      if (!user || require('./accountRoles').hasRole(user, 'admin') || require('../config/verificacionConfig').pendienteNueva(user)) throw fail(403, 'Cuenta no disponible');
      assertAccount(user, context.rol);
      if (restrictedRoles && !user.emailVerifiedAt) throw fail(403, 'Verifica tu correo local antes de vincular');
      const login = await require('../models/sesion').findOneAndUpdate({ _id: id(context.sid), usuarioId: user._id,
        credentialVersion: context.cv, expiresAt: { $gt: new Date() }, externalIdentityId: { $exists: false } },
        { $inc: { accountGuard: 1 } }, { session, returnDocument: 'after' });
      if (!login) throw fail(403, 'Sesión local requerida');
      let identity = await Identity.findOne(key).select('+openId +unionId').session(session);
      if (identity && (String(identity.usuarioId) !== String(user._id) || identity.status !== 'verified' || identity.revokedAt))
        throw fail(409, 'Identidad ya registrada o revocada');
      if (restrictedRoles && !identity && await Identity.exists({ usuarioId: user._id, proveedor: 'tiktok' }).session(session))
        throw fail(409, 'La cuenta ya tiene una identidad TikTok; cambio fuera de TK-01');
      if (union.unionId && await Identity.exists({ proveedor: 'tiktok', ...union,
        ...(identity ? { _id: { $ne: identity._id } } : {}) }).session(session)) throw fail(409, 'Identidad contradictoria');
      if (identity?.unionId && union.unionId && (identity.unionId !== union.unionId || identity.unionNamespace !== union.unionNamespace))
        throw fail(409, 'Identidad contradictoria');
      if (!identity) {
        [identity] = await Identity.create([{ ...key, ...union, usuarioId: user._id,
          username: claim.username === undefined ? undefined : text(claim.username), linkedAt: new Date(),
          verifiedAt: proof.verifiedAt, verificationMethod: proof.method, status: 'verified' }], { session });
        await audit({ action: 'identity_linked', targetId: identity._id, usuarioId: user._id,
          actorId: user._id, method: proof.method, evidenceReference: proof.reference }, session);
      }
      const profile = verifiedProfile(claim);
      if (profile) await User.updateOne({ _id: user._id }, { $set: { tiktokProfile: profile } }, { session });
      gate(); return { linked: true };
    });
  }
  async function revokeIdentity(identityId, actorId) {
    gate();
    return transaction(async session => {
      const identity = await Identity.findOne({ _id: id(identityId), usuarioId: id(actorId), status: 'verified' }).session(session);
      if (!identity) throw fail(404, 'Identidad no encontrada');
      identity.status = 'revoked'; identity.revokedAt = new Date(); identity.revision++;
      await identity.save({ session });
      await audit({ action: 'identity_revoked', targetId: identity._id, usuarioId: identity.usuarioId,
        actorId, method: 'owner_revocation' }, session);
    });
  }
  async function observePurchaseSender(data, actorId) {
    gate();
    // Solo invocar tras detectar una solicitud comercial; no ingerir listas de espectadores.
    const key = { plataforma: text(data.plataforma, 48), namespace: text(data.namespace),
      externalId: text(data.externalId, 512), vendedorId: id(actorId), ...(data.liveId ? { liveId: id(data.liveId) } : { liveId: null }) };
    const usernameObserved = text(data.usernameObserved);
    return transaction(async session => {
      await seller(actorId, session);
      if (key.liveId && !await Live.exists({ _id: key.liveId, vendedorId: actorId }).session(session))
        throw fail(404, 'LIVE no encontrado');
      return Sender.findOneAndUpdate(key, { $set: { usernameObserved, lastObservedAt: new Date() },
        $setOnInsert: { firstObservedAt: new Date(), status: 'unlinked', revision: 0 } },
      { upsert: true, returnDocument: 'after', runValidators: true, session });
    });
  }
  async function getSender(senderId, actorId) {
    gate(); await seller(actorId, null);
    const result = await Sender.findOne({ _id: id(senderId), vendedorId: id(actorId) });
    if (!result) throw fail(404, 'Emisor no encontrado');
    return result.toJSON();
  }
  async function linkSender(senderId, actorId, assertion) {
    gate();
    if (typeof verifySenderLink !== 'function') throw fail(503, 'Verificador no configurado');
    // No entregar candidatos al verificador ni al cliente antes de comprobar el ámbito.
    await getSender(senderId, actorId);
    const verified = await verifySenderLink(assertion);
    const proof = evidence(verified?.evidence);
    if (!['verified_challenge', 'manual_verified'].includes(proof.method)) throw fail(403, 'Prueba insuficiente');
    return transaction(async session => {
      await seller(actorId, session);
      const sender = await Sender.findOne({ _id: id(senderId), vendedorId: id(actorId) }).select('+externalId').session(session);
      if (!sender) throw fail(404, 'Emisor no encontrado');
      if (String(verified.senderId) !== String(sender._id) || String(verified.vendedorId) !== String(actorId) ||
          verified.externalId !== sender.externalId || verified.plataforma !== sender.plataforma || verified.namespace !== sender.namespace)
        throw fail(403, 'Evidencia fuera de contexto');
      const usuarioId = id(verified.usuarioId);
      if (!await User.exists({ _id: usuarioId, estado: 'activo', deletedAt: null }).session(session))
        throw fail(403, 'Comprador no disponible');
      if (sender.usuarioId && String(sender.usuarioId) !== usuarioId) throw fail(409, 'Asociacion contradictoria');
      if (verified.challenge) await require('./identityChallengeService').consumeChallenge(verified.challenge, { session, sender, usuarioId });
      const key = { plataforma: sender.plataforma, namespace: sender.namespace, externalId: sender.externalId };
      const owner = await Owner.findOne(key).session(session);
      if (owner && String(owner.usuarioId) !== usuarioId) throw fail(409, 'Titularidad contradictoria');
      if (!owner) await Owner.create([{ ...key, usuarioId }], { session });
      sender.usuarioId = usuarioId; sender.status = 'linked'; sender.evidence = { ...proof, confidence: 'verified' }; sender.revokedAt = undefined; sender.revision++;
      await sender.save({ session });
      await audit({ action: 'sender_linked', targetId: sender._id, usuarioId, actorId,
        vendedorId: actorId, method: proof.method, evidenceReference: proof.reference }, session);
      return sender.toJSON();
    });
  }
  async function revokeSender(senderId, actorId) {
    gate();
    return transaction(async session => {
      await seller(actorId, session);
      const sender = await Sender.findOne({ _id: id(senderId), vendedorId: id(actorId), status: 'linked' }).session(session);
      if (!sender) throw fail(404, 'Emisor no encontrado');
      sender.status = 'revoked'; sender.revokedAt = new Date(); sender.revision++;
      await sender.save({ session });
      await audit({ action: 'sender_revoked', targetId: sender._id, usuarioId: sender.usuarioId,
        actorId, vendedorId: actorId, method: 'seller_revocation' }, session);
    });
  }
  return Object.freeze({ authenticate, prepareLogin, completeLogin, prepareLink, linkAccount, assertAccount, assertBuyer: assertAccount, revokeIdentity, observePurchaseSender, getSender, linkSender, revokeSender });
}
module.exports = { createIdentityService };
