const Sesion = require('../models/sesion');
const jwt = require('jsonwebtoken');
const User = require('../models/users');
const { version, vigente } = require('../services/credentialService');
module.exports = async (req, res, next) => {
  const rechazar = () => res.status(401).json({ mensaje: 'Sesion invalida o vencida' });
  try {
    const authorization = req.headers.authorization;
    if (typeof authorization !== 'string' || !authorization.startsWith('Bearer ')) return rechazar();
    const decoded = jwt.verify(authorization.slice(7), process.env.JWT_SECRET, { algorithms: ['HS256'] });
    if (decoded.scope !== undefined || !decoded.sid || !decoded.id) return rechazar();
    const usuario = await require('../services/adminAccountService').expireIfNeeded(await User.findById(decoded.id));
    if (!vigente(usuario) || require('../config/verificacionConfig').pendienteNueva(usuario) || (decoded.cv ?? null) !== version(usuario)) return rechazar();
    const beta = require('../config/renderBetaConfig');
    if (!beta.accountAllowed(usuario)) return rechazar();
    const sesion = await Sesion.findOne({ _id: decoded.sid, usuarioId: decoded.id,
      credentialVersion: version(usuario), expiresAt: { $gt: new Date() } });
    if (!sesion) return rechazar();
    if (sesion.externalIdentityId && !await require('../models/identidadExterna').exists({
      _id: sesion.externalIdentityId, usuarioId: usuario._id, status: 'verified',
      revision: sesion.identityRevision, revokedAt: null,
      ...beta.identityScope(),
    })) return rechazar();
    if (usuario.authenticationMode === 'external' && !sesion.externalIdentityId) return rechazar();
    const projected = usuario.toJSON ? usuario : { ...usuario };
    const available = require('../services/accountRoles').roles(usuario);
    const active = sesion.activeRole || usuario.rol;
    if (!available.includes(active)) return rechazar();
    projected.roles = available;
    projected.rol = active; // Proyección de sesión: nunca guardar este documento.
    req.sesionId = decoded.sid;
    req.usuario = projected;
    next();
  } catch { return rechazar(); }
};
