const jwt = require('jsonwebtoken');
const User = require('../models/users');
const Sesion = require('../models/sesion');
const credenciales = require('./credentialService');
// Emisor único de sesiones MIO. Solo contratos internos; nunca recibe claims de un cliente.
async function generarToken(usuario, identidad) {
  const beta = require('../config/renderBetaConfig');
  if (!beta.accountAllowed(usuario) || (process.env.MIO_BETA_PROFILE && usuario.authenticationMode === 'external' && !identidad)) return null;
  if (identidad && Object.entries(beta.identityScope()).some(([k,v]) => identidad[k] !== v)) return null;
  const cv = credenciales.version(usuario);
  const sesion = await Sesion.create({ usuarioId: usuario._id, credentialVersion: cv, authenticatedAt: new Date(),
    ...(identidad ? { externalIdentityId: identidad._id, identityRevision: identidad.revision } : {}),
    expiresAt: new Date(Date.now() + 1800000) });
  const filtro = credenciales.filtroVersion(usuario);
  if (usuario.password) filtro.password = usuario.password;
  const identidadVigente = !identidad || await require('../models/identidadExterna').exists({
    _id: identidad._id, usuarioId: usuario._id, status: 'verified', revokedAt: null, revision: identidad.revision,
  });
  if (!await User.exists(filtro) || !identidadVigente || !beta.accountAllowed(usuario)) {
    await Sesion.deleteOne({ _id: sesion._id, usuarioId: usuario._id });
    return null;
  }
  return jwt.sign({ id: usuario._id, sid: String(sesion._id), cv }, process.env.JWT_SECRET,
    { algorithm: 'HS256', expiresIn: '30m' });
}

const MAX_ABSOLUTE_SESSION_MS = 8 * 3600 * 1000;

async function renovarToken(usuario, sesionId) {
  const beta = require('../config/renderBetaConfig');
  if (!usuario || !sesionId || !credenciales.vigente(usuario) || !beta.accountAllowed(usuario)) return null;
  const cv = credenciales.version(usuario);
  const now = Date.now();
  const minAuth = new Date(now - MAX_ABSOLUTE_SESSION_MS);
  const sesion = await Sesion.findOne({
    _id: sesionId,
    usuarioId: usuario._id,
    credentialVersion: cv,
    expiresAt: { $gt: new Date(now) },
    $or: [{ authenticatedAt: { $gt: minAuth } }, { authenticatedAt: null }],
  }).lean();
  if (!sesion) return null;
  const authBase = sesion.authenticatedAt ? +new Date(sesion.authenticatedAt) : now;
  if (now - authBase >= MAX_ABSOLUTE_SESSION_MS) return null;
  const nuevaExpiracion = new Date(Math.min(now + 1800000, authBase + MAX_ABSOLUTE_SESSION_MS));
  const updated = await Sesion.findOneAndUpdate(
    { _id: sesionId, usuarioId: usuario._id, credentialVersion: cv, expiresAt: { $gt: new Date(now) } },
    { $set: { expiresAt: nuevaExpiracion } },
    { returnDocument: 'after' },
  );
  if (!updated) return null;
  if (updated.externalIdentityId && !await require('../models/identidadExterna').exists({
    _id: updated.externalIdentityId, usuarioId: usuario._id, status: 'verified',
    revision: updated.identityRevision, revokedAt: null, ...beta.identityScope(),
  })) return null;
  return {
    token: jwt.sign({ id: usuario._id, sid: String(updated._id), cv }, process.env.JWT_SECRET, { algorithm: 'HS256', expiresIn: '30m' }),
    expiresAt: nuevaExpiracion.toISOString(),
    absoluteExpiresAt: new Date(authBase + MAX_ABSOLUTE_SESSION_MS).toISOString(),
  };
}

module.exports = { generarToken, renovarToken };
