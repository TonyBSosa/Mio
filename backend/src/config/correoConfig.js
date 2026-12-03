const validoEmail = valor => typeof valor === 'string' && valor.length <= 254 && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/u.test(valor);
const configuracion = (env = process.env) => {
  const fallo = () => { throw new Error('Configuracion de correo invalida'); };
  const provider = env.EMAIL_PROVIDER ?? 'smtp';
  if (!['smtp', 'brevo'].includes(provider) || !validoEmail(env.MAIL_FROM)) fallo();
  let base;
  try { base = new URL(env.APP_URL); } catch { fallo(); }
  const desarrolloLocal = env.NODE_ENV !== 'production' && base.protocol === 'http:' &&
    ['localhost', '127.0.0.1', '[::1]'].includes(base.hostname);
  if ((!desarrolloLocal && base.protocol !== 'https:') || base.username || base.password ||
      base.search || base.hash || base.pathname !== '/') fallo();
  if (provider === 'brevo') {
    // Confirmación operativa: no es una opción de la API ni desactiva el tracking.
    // Requiere validación manual previa de enlaces directos recibidos en esta cuenta.
    if (env.BREVO_CLICK_TRACKING_DISABLED !== 'true') fallo();
    if (typeof env.BREVO_API_KEY !== 'string' || !env.BREVO_API_KEY ||
        env.BREVO_API_KEY.length > 4096 || /[\s\x00-\x1f\x7f]/.test(env.BREVO_API_KEY)) fallo();
    return { provider, base, from: env.MAIL_FROM, apiKey: env.BREVO_API_KEY };
  }
  const host = env.SMTP_HOST, port = env.SMTP_PORT ?? '587';
  if (typeof host !== 'string' || host.length > 253 || !host.split('.').every(label => /^[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?$/i.test(label)) ||
      !/^\d+$/.test(port) || +port < 1 || +port > 65535 ||
      typeof env.SMTP_USER !== 'string' || typeof env.SMTP_PASSWORD !== 'string' ||
      !env.SMTP_USER || !env.SMTP_PASSWORD || /[\r\n\0]/.test(env.SMTP_USER + env.SMTP_PASSWORD)) fallo();
  return { provider, base, from: env.MAIL_FROM, host, port: +port,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } };
};
module.exports = { configuracion, validoEmail };
