const { randomBytes, timingSafeEqual } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const synthetic = email => typeof email === 'string' && /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@mio-dev\.invalid$/i.test(email) && email.length <= 254;
function removeAccess(local, instanceId) {
  const file = path.join(local, 'mailbox-access.json');
  try {
    if (JSON.parse(fs.readFileSync(file, 'utf8')).instanceId === instanceId) fs.rmSync(file, { force: true });
  } catch (error) { if (error.code !== 'ENOENT') throw error; }
}
function createMailbox(config, { now = Date.now } = {}) {
  if (config.MIO_DEV_PROFILE !== 'MIO-DEV-7.0' || config.NODE_ENV !== 'test' || config.SMTP_MODE !== 'simulated' ||
      config.APP_URL !== 'http://127.0.0.1:4207') throw new Error('Bandeja exclusiva DEV');
  let capability = randomBytes(32).toString('hex');
  const messages = [];
  function capture(type, email, token, options = {}) {
    const pattern = type === 'verification' ? /^[a-f0-9]{24}\.[a-f0-9]{64}$/ : /^[a-f0-9]{64}$/;
    if (!synthetic(email) || !['verification', 'recovery'].includes(type) || typeof token !== 'string' || !pattern.test(token))
      throw new Error('Correo simulado no admitido');
    const at = now();
    const expiresAt = options.expiresAt ? +new Date(options.expiresAt) : at + (type === 'verification' ? 86400000 : 1800000);
    if (!Number.isFinite(expiresAt)) throw new Error('Vencimiento inválido');
    const url = new URL(type === 'verification' ? '/verificar-correo' : '/recuperar', config.APP_URL);
    url.hash = new URLSearchParams({ token }).toString();
    if (messages.length >= 100) messages.shift();
    messages.push({ id: randomBytes(12).toString('hex'), type, email, at, expiresAt, url: url.href });
    return { simulated: true };
  }
  function captureReserva(email, id) {
    if (!synthetic(email) || !/^[a-f0-9]{24}$/.test(id)) throw new Error('Correo simulado no admitido');
    const mensaje = require('../../backend/src/services/reservaAceptadaMensaje').mensajeReserva(config.APP_URL);
    if (messages.length >= 100) messages.shift();
    messages.push({ id, type: 'reservation', email, at: now(), expiresAt: now() + 86400000,
      url: new URL('/cliente/inicio', config.APP_URL).href, ...mensaje });
    return { simulated: true };
  }
  const hosts = ['127.0.0.1:3007', 'localhost:3007'];
  function guard(req, res, next) {
    res.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'" });
    if (!['127.0.0.1', '::ffff:127.0.0.1', '::1'].includes(req.socket.remoteAddress) || !hosts.includes(req.headers.host) ||
      (req.headers.origin && req.headers.origin !== `http://${req.headers.host}`) ||
      (req.headers['sec-fetch-site'] && !['same-origin', 'none'].includes(req.headers['sec-fetch-site']))) return res.sendStatus(403);
    next();
  }
  function mount(app) {
    app.use('/__dev/mailbox', guard);
    app.get('/__dev/mailbox', (_, res) => res.type('html').send('<!doctype html><html lang="es"><meta charset="utf-8"><title>Correo simulado DEV</title><h1>Correo simulado DEV</h1><p>Solo cuentas @mio-dev.invalid. Los mensajes se pierden al reiniciar.</p><button id="refresh">Actualizar</button><p id="status"></p><ul id="messages"></ul><script src="/__dev/mailbox/client.js"></script></html>'));
    app.get('/__dev/mailbox/client.js', (_, res) => res.type('js').send(client));
    app.get('/__dev/mailbox/messages', (req, res) => {
      const supplied = req.headers.authorization || '';
      const expected = `Bearer ${capability}`;
      if (!capability || !/^Bearer [a-f0-9]{64}$/.test(supplied) || !timingSafeEqual(Buffer.from(supplied), Buffer.from(expected))) return res.sendStatus(403);
      res.json(messages.map(m => ({ ...m, expired: m.expiresAt <= now() })).reverse());
    });
  }
  return { capture, captureReserva, mount, count: () => messages.length, clear: () => { messages.length = 0; },
    publish(local, instanceId) {
      const file = path.join(local, 'mailbox-access.json');
      fs.writeFileSync(file, JSON.stringify({ instanceId, capability }), { mode: 0o600 });
      return () => { capability = ''; messages.length = 0; removeAccess(local, instanceId); };
    } };
}
const client = `(() => {
  let capability = new URLSearchParams(location.hash.slice(1)).get('access') || '';
  history.replaceState(null, '', '/__dev/mailbox');
  const status = document.getElementById('status'), list = document.getElementById('messages');
  async function refresh() {
    list.replaceChildren();
    try {
      const response = await fetch('/__dev/mailbox/messages', {headers:{Authorization:'Bearer '+capability},cache:'no-store'});
      if (!response.ok) throw new Error();
      const messages = await response.json();
      status.textContent = messages.length ? 'Mensajes simulados: '+messages.length : 'Sin mensajes. Registra una cuenta sintética o solicita recuperación.';
      for (const m of messages) {
        const li = document.createElement('li'), a = document.createElement('a');
        li.textContent = m.email+' — '+(m.type==='reservation'?'Reserva aceptada':m.type==='verification'?'Verificación':'Recuperación')+' — '+new Date(m.at).toLocaleString()+' — vence '+new Date(m.expiresAt).toLocaleString()+' ';
        a.textContent = m.expired ? 'Enlace vencido (comprobar rechazo)' : 'Abrir enlace';
        a.href=m.url; a.target='_blank'; a.rel='noopener noreferrer'; li.append(a); if(m.type==='reservation'){const text=document.createElement('pre');text.textContent=m.subject+String.fromCharCode(10)+m.text;li.append(text);} list.append(li);
      }
    } catch { status.textContent='Acceso no disponible. Abre de nuevo con npm run dev:mailbox.'; }
  }
  document.getElementById('refresh').addEventListener('click',refresh);
  addEventListener('pagehide',()=>{capability='';}); refresh();
})();`;
module.exports = { createMailbox, synthetic, removeAccess };
