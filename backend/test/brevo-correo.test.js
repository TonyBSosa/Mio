const { test } = require('node:test');
const assert = require('node:assert/strict');
const correo = require('../src/services/correoService');
const { configuracion } = require('../src/config/correoConfig');
const { registrar } = require('../src/services/diagnosticoRecuperacion');
const base = { NODE_ENV: 'test', EMAIL_PROVIDER: 'brevo', BREVO_API_KEY: 'PRIVATE_SYNTHETIC_KEY',
  BREVO_CLICK_TRACKING_DISABLED: 'true', MAIL_FROM: 'mio@example.invalid', APP_URL: 'http://127.0.0.1:4207' };
const recovery = 'a'.repeat(64), verification = 'b'.repeat(24) + '.' + 'c'.repeat(64);
function env(t, values = base) {
  for (const [key, value] of Object.entries(values)) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => { if (previous === undefined) delete process.env[key]; else process.env[key] = previous; });
  }
}
const ok = () => ({ status: 201, body: { cancel: async () => {} } });

test('proveedor explícito, SMTP heredado y Brevo sin credenciales SMTP; falla cerrado', () => {
  const config = configuracion(base);
  assert.equal(config.provider, 'brevo'); assert.equal(config.auth, undefined);
  for (const change of [{ EMAIL_PROVIDER: 'other' }, { EMAIL_PROVIDER: '' }, { BREVO_API_KEY: '' },
    { BREVO_API_KEY: 'key\r\nprivate' }, { BREVO_API_KEY: 'key with spaces' },
    { MAIL_FROM: 'MIO <mio@example.invalid>' }, { BREVO_CLICK_TRACKING_DISABLED: 'false' },
    { BREVO_CLICK_TRACKING_DISABLED: undefined }, { APP_URL: 'https://example.invalid/path' }]) {
    assert.throws(() => configuracion({ ...base, ...change }), /^Error: Configuracion de correo invalida$/);
  }
  const smtp = { ...base, EMAIL_PROVIDER: undefined, SMTP_HOST: 'smtp.example.invalid',
    SMTP_USER: 'test', SMTP_PASSWORD: 'synthetic' };
  assert.equal(configuracion(smtp).provider, 'smtp');
  assert.equal(configuracion({ ...smtp, EMAIL_PROVIDER: 'smtp' }).port, 587);
});

test('Brevo envía ambas plantillas solo como texto directo; SMTP conserva su HTML', async t => {
  const payloads = [];
  env(t);
  const fetchImpl = async (url, options) => {
    assert.equal(url, 'https://api.brevo.com/v3/smtp/email');
    assert.equal(options.method, 'POST'); assert.equal(options.redirect, 'error');
    assert.equal(options.headers['api-key'], base.BREVO_API_KEY);
    assert.equal(options.signal.aborted, false);
    payloads.push(JSON.parse(options.body)); return ok();
  };
  const transport = () => assert.fail('No debe usar SMTP');
  await correo.enviarRecuperacion('test@example.invalid', recovery, { fetchImpl, createTransport: transport });
  await correo.enviarVerificacion('test@example.invalid', verification, { fetchImpl, createTransport: transport });
  const smtpMessages = [];
  env(t, { EMAIL_PROVIDER: 'smtp', SMTP_HOST: 'smtp.example.invalid', SMTP_USER: 'test', SMTP_PASSWORD: 'synthetic' });
  const createTransport = () => ({ close() {}, sendMail: async message => { smtpMessages.push(message); return {}; } });
  await correo.enviarRecuperacion('test@example.invalid', recovery, { createTransport });
  await correo.enviarVerificacion('test@example.invalid', verification, { createTransport });
  assert.equal(smtpMessages[0].html, undefined);
  assert.match(smtpMessages[1].html, /<a href=/);
  payloads.forEach((payload, i) => {
    assert.equal(payload.textContent, smtpMessages[i].text);
    assert.equal(Object.hasOwn(payload, 'htmlContent'), false);
    assert.equal(Object.hasOwn(payload, 'templateId'), false);
    assert.equal(payload.subject, smtpMessages[i].subject);
    assert.deepEqual(payload.sender, { email: base.MAIL_FROM });
    assert.deepEqual(payload.to, [{ email: 'test@example.invalid', contactPixelTrackingConsent: false }]);
    const link = new URL(payload.textContent.match(/http:\/\/\S+/)[0]);
    assert.equal(link.search, '');
    assert.equal(new URLSearchParams(link.hash.slice(1)).get('token'), i ? verification : recovery);
    assert.equal(payload.headers, undefined); // No fingir controles de tracking no soportados.
  });
});

test('Brevo: errores HTTP/red sanitizados, sin reintentos ni fallback, cuerpo nunca leído', async t => {
  env(t);
  const logs = []; t.mock.method(console, 'error', (...args) => logs.push(args));
  for (const [status, category] of [[400, 'proveedor'], [401, 'autenticacion'], [403, 'autenticacion'],
    [429, 'cuota'], [500, 'proveedor'], [302, 'proveedor']]) {
    let calls = 0, cancelled = 0;
    await assert.rejects(correo.enviarVerificacion('test@example.invalid', verification, {
      fetchImpl: async () => {
        calls++; return { status, body: { cancel: async () => { cancelled++; } },
          json: () => assert.fail('No leer cuerpos'), text: () => assert.fail('No leer cuerpos') };
      }, createTransport: () => assert.fail('No fallback SMTP'),
    }).catch(error => { registrar(error); throw error; }), /No se pudo procesar el correo/);
    assert.equal(calls, 1); assert.equal(cancelled, 1);
    assert.equal(JSON.parse(logs.at(-1)[1]).categoria, category);
    assert.equal(JSON.parse(logs.at(-1)[1]).etapa, 'brevo_envio');
  }
  let calls = 0;
  await assert.rejects(correo.enviarRecuperacion('test@example.invalid', recovery, {
    fetchImpl: async () => { calls++; throw new Error(base.BREVO_API_KEY + recovery); },
  }).catch(error => { registrar(error); throw error; }), /No se pudo procesar el correo/);
  assert.equal(calls, 1);
  assert.doesNotMatch(JSON.stringify(logs), /PRIVATE_SYNTHETIC|example.invalid|aaaaaa|cccccc/);
});

test('Brevo: deadline aborta incluso sin respuesta; sin reenvío; expirados no salen', async t => {
  env(t); let signal, calls = 0;
  await assert.rejects(correo.enviarRecuperacion('test@example.invalid', recovery, {
    deadlineMs: 10, fetchImpl: async (_, options) => {
      calls++; signal = options.signal; return new Promise(() => {});
    },
  }), /No se pudo procesar el correo/);
  assert.equal(signal.aborted, true); assert.equal(calls, 1);
  await assert.rejects(correo.enviarVerificacion('test@example.invalid', verification, {
    expiresAt: new Date(0), fetchImpl: () => assert.fail('Token vencido'),
  }));
  await assert.rejects(correo.verificarSMTP({ createTransport: () => assert.fail('No verificar SMTP con Brevo') }));
});

test('DEV intercepta ambos correos aunque Brevo esté seleccionado; ninguna salida de red', async t => {
  env(t); t.mock.method(globalThis, 'fetch', () => assert.fail('DEV nunca llama Brevo'));
  const mail = require.resolve('../src/services/correoService'), oldMail = require.cache[mail];
  const storage = require.resolve('../src/services/comprobanteStorage'), oldStorage = require.cache[storage];
  t.after(() => {
    require.cache[mail] = oldMail;
    if (oldStorage) require.cache[storage] = oldStorage; else delete require.cache[storage];
  });
  const adapter = require('../../scripts/dev/adapters.cjs').install({
    MIO_DEV_PROFILE: 'MIO-DEV-7.0', NODE_ENV: 'test', SMTP_MODE: 'simulated',
    STORAGE_MODE: 'simulated', APP_URL: 'http://127.0.0.1:4207',
  });
  try {
    await require(mail).enviarRecuperacion('test@mio-dev.invalid', recovery);
    await require(mail).enviarVerificacion('test@mio-dev.invalid', verification);
    assert.equal(adapter.counts().simulatedMail, 2);
  } finally { adapter.clear(); }
});


test('CLI sintético: guardas, tokens internos, restauración y autenticación normal bloqueada', async () => {
  const vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
  const source = fs.readFileSync(path.join(__dirname, '../src/scripts/probarCorreoBrevo.js'), 'utf8');
  const cases = [
    { change: { NODE_ENV: 'production' }, blocked: true },
    { change: { APP_URL: 'https://example.invalid' }, blocked: true },
    { change: { APP_URL: 'http://example.invalid' }, blocked: true },
    { change: { BREVO_CLICK_TRACKING_DISABLED: 'true' }, blocked: true },
    { change: { MONGO_URI: 'mongodb://synthetic.invalid/test' }, blocked: true },
    { change: { JWT_SECRET: 'SYNTHETIC_SECRET' }, blocked: true },
    { args: ['--send'], blocked: true },
    { args: ['--send-synthetic', 'arbitrary-token'], blocked: true },
    { change: { BREVO_CLICK_TRACKING_DISABLED: undefined } },
    {},
    { failSend: true },
  ];
  for (const scenario of cases) {
    const vars = { ...base, BREVO_CLICK_TRACKING_DISABLED: 'false',
      MAIL_TEST_TO: 'owned@example.invalid', ...scenario.change };
    const originalFlag = vars.BREVO_CLICK_TRACKING_DISABLED;
    let sent = 0, failed = false;
    const processStub = { argv: ['node', 'script', ...(scenario.args || ['--send-synthetic'])], env: vars, exitCode: 0 };
    const checkSend = (to, token, pattern) => {
      assert.equal(vars.BREVO_CLICK_TRACKING_DISABLED, 'true');
      assert.equal(to, vars.MAIL_TEST_TO);
      assert.match(token, pattern); sent++;
      if (scenario.failSend) throw new Error('SYNTHETIC_DELIVERY_FAILURE');
    };
    await vm.runInNewContext(source, {
      process: processStub, console: { log() {} },
      require(name) {
        if (name === 'node:crypto') return require(name);
        if (name === '../config/correoConfig') return {
          validoEmail: require('../src/config/correoConfig').validoEmail, configuracion };
        if (name === '../services/diagnosticoRecuperacion') return { registrar: () => { failed = true; } };
        if (name === '../services/correoService') return {
          async enviarVerificacion(to, token) { checkSend(to, token, /^[a-f0-9]{24}\.[a-f0-9]{64}$/); },
          async enviarRecuperacion(to, token) { checkSend(to, token, /^[a-f0-9]{64}$/); },
        };
        assert.fail('Importación fuera del transporte: ' + name);
      },
    });
    assert.equal(sent, scenario.blocked ? 0 : scenario.failSend ? 1 : 2);
    assert.equal(failed, Boolean(scenario.blocked || scenario.failSend));
    assert.equal(processStub.exitCode, failed ? 1 : 0);
    assert.equal(vars.BREVO_CLICK_TRACKING_DISABLED, originalFlag);
    if (!scenario.blocked) assert.throws(() => configuracion(vars), /Configuracion de correo invalida/);
  }
});
