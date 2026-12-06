// CLI aislado: solo dos mensajes sintéticos. No carga .env, servidor ni modelos.
const { randomBytes } = require('node:crypto');
const { configuracion, validoEmail } = require('../config/correoConfig');
const { registrar } = require('../services/diagnosticoRecuperacion');
async function main() {
  if (process.argv.length !== 3 || process.argv[2] !== '--send-synthetic' ||
      process.env.NODE_ENV !== 'test' || process.env.EMAIL_PROVIDER !== 'brevo' ||
      !validoEmail(process.env.MAIL_TEST_TO) || process.env.MONGO_URI || process.env.JWT_SECRET ||
      ![undefined, 'false'].includes(process.env.BREVO_CLICK_TRACKING_DISABLED)) {
    throw new Error('Prueba sintética requiere CLI explícito, entorno test aislado y autenticación Brevo deshabilitada');
  }
  // Validar en una copia antes de permitir la excepción exclusiva de este proceso.
  const config = configuracion({ ...process.env, BREVO_CLICK_TRACKING_DISABLED: 'true' });
  if (config.base.protocol !== 'http:' || !['127.0.0.1', 'localhost', '[::1]'].includes(config.base.hostname))
    throw new Error('La prueba solo admite APP_URL HTTP loopback; nunca una aplicación publicada');
  const previous = process.env.BREVO_CLICK_TRACKING_DISABLED;
  try {
    // No persiste configuración ni instala servidor/cola: solo los tokens creados aquí.
    process.env.BREVO_CLICK_TRACKING_DISABLED = 'true';
    const correo = require('../services/correoService');
    await correo.enviarVerificacion(process.env.MAIL_TEST_TO,
      randomBytes(12).toString('hex') + '.' + randomBytes(32).toString('hex'));
    await correo.enviarRecuperacion(process.env.MAIL_TEST_TO, randomBytes(32).toString('hex'));
    console.log('brevo_prueba_aceptada: dos mensajes sintéticos; comprobar recepción y enlaces directos en el buzón');
  } finally {
    if (previous === undefined) delete process.env.BREVO_CLICK_TRACKING_DISABLED;
    else process.env.BREVO_CLICK_TRACKING_DISABLED = previous;
  }
}
main().catch(error => { registrar(error); process.exitCode = 1; });
