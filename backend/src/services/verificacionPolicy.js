const config = require('../config/verificacionConfig');

const requiereVerificacion = usuario => !usuario.emailVerifiedAt &&
  (config.pendienteNueva(usuario) || config.modoHistorico() === 'sensitive');
const cambiaDatosSensiblesPedido = datos =>
  ['clienteId', 'liveId', 'producto', 'productoId', 'cantidad', 'precio']
    .some(campo => datos?.[campo] !== undefined);
const estado = (usuario, ahora = new Date()) => ({
  verified: !!usuario.emailVerifiedAt,
  legacy: usuario.emailVerificationRequired !== true,
  registrationExpired: !!usuario.registrationPendingUntil && usuario.registrationPendingUntil <= ahora,
  mensaje: usuario.emailVerifiedAt ? 'Correo verificado.' : 'Verifica tu correo para proteger tu cuenta.',
});

module.exports = { requiereVerificacion, cambiaDatosSensiblesPedido, estado };
