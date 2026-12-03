const User = require('../models/users');
const Session = require('../models/sesion');
const credentials = require('./credentialService');
const { roles } = require('./accountRoles');
const fail = (status, mensaje) => Object.assign(new Error(mensaje), { status, mensaje });
async function reauthenticate(user, password) {
  const current = await User.findById(user._id).select('+password');
  if (!credentials.vigente(current) || current.authenticationMode === 'external' ||
      require('../config/verificacionConfig').pendienteNueva(current) ||
      typeof password !== 'string' || !password || Buffer.byteLength(password) > 4096 ||
      !await require('./passwordPolicy').verificarPassword(password, current.password))
    throw fail(403, 'Confirma tu contraseña local vigente.');
  return current;
}
async function switchRole(user, sid, data) {
  if (!require('../config/accountPolicy').roleSwitchingEnabled())
    throw fail(403, 'La habilitación y el cambio de roles están temporalmente deshabilitados.');
  if (!['cliente', 'vendedor'].includes(data?.rol)) throw fail(400, 'Rol no permitido');
  const initial = await User.findById(user._id);
  if (!credentials.vigente(initial)) throw fail(403, 'Cuenta no disponible');
  const adding = !roles(initial).includes(data.rol);
  if (adding) {
    if (data.confirmar !== true || roles(initial).includes('admin')) throw fail(403, 'Autoriza habilitar el rol');
    if (initial.authenticationMode !== 'external') {
      const verified = await reauthenticate(user, data.password);
      if (credentials.version(verified) !== credentials.version(initial)) throw fail(409, 'La cuenta cambió');
    }
  }
  return require('mongoose').connection.transaction(async session => {
    const current = await User.findOneAndUpdate(credentials.filtroVersion(initial),
      { $inc: { accountGuard: 1 } }, { session, returnDocument: 'after' });
    if (!current || require('../config/verificacionConfig').pendienteNueva(current)) throw fail(403, 'Cuenta no disponible');
    let available = roles(current);
    if (!available.includes(data.rol)) {
      if (!adding || available.includes('admin')) throw fail(403, 'Rol no autorizado');
      if (current.authenticationMode === 'external') {
        // Reautenticación OAuth reciente; sesiones históricas requieren nuevo login.
        const oauth = await Session.findOne({ _id: sid, usuarioId: current._id,
          credentialVersion: credentials.version(current), expiresAt: { $gt: new Date() }, authenticatedAt: { $gt: new Date(Date.now()-5*60000) } }).session(session);
        if (!oauth?.externalIdentityId || !await require('../models/identidadExterna').findOneAndUpdate({
          _id: oauth.externalIdentityId, usuarioId: current._id, status: 'verified', revokedAt: null,
          revision: oauth.identityRevision }, { $inc: { linkGuard: 1 } }, { session }))
          throw fail(403, 'Inicia sesión de nuevo con TikTok para habilitar el rol');
      }
      available = [...new Set([...available, data.rol])];
      await User.updateOne({ _id: current._id }, { $set: { roles: available } }, { session, runValidators: true });
    }
    const login = await Session.findOneAndUpdate({ _id: sid, usuarioId: current._id,
      credentialVersion: credentials.version(current), expiresAt: { $gt: new Date() } },
      { $set: { activeRole: data.rol }, $inc: { accountGuard: 1 } }, { session, returnDocument: 'after' });
    if (!login) throw fail(401, 'Sesión vencida');
    return { ...current.toJSON(), roles: available, rol: data.rol };
  });
}
module.exports = { reauthenticate, switchRole };
