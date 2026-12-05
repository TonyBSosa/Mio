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
module.exports = { generarToken };
