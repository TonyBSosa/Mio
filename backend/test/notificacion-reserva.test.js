const { test } = require('node:test');
const assert = require('node:assert/strict');
const correo = require('../src/services/correoService');
test('M9-07: plantilla mínima y un solo intento HTTPS; respuesta no acredita recepción', async t => {
  const values = { EMAIL_PROVIDER: 'brevo', MAIL_FROM: 'avisos@example.invalid', APP_URL: 'https://mio.example.invalid',
    BREVO_API_KEY: 'synthetic-test-key', BREVO_CLICK_TRACKING_DISABLED: 'true' };
  const previous = Object.fromEntries(Object.keys(values).map(k => [k, process.env[k]]));
  Object.assign(process.env, values);
  t.after(() => { for (const [k,v] of Object.entries(previous)) if (v === undefined) delete process.env[k]; else process.env[k]=v; });
  let calls = 0;
  const send = status => correo.enviarReservaAceptada('buyer@example.invalid', 'a'.repeat(24), {
    fetchImpl: async (url, options) => {
      calls++; assert.equal(url, 'https://api.brevo.com/v3/smtp/email');
      const body = JSON.parse(options.body);
      assert.equal(body.subject, 'Tu reserva ha sido aceptada — MIO');
      assert.match(body.textContent, /https:\/\/mio.example.invalid\/cliente\/inicio/);
      assert.doesNotMatch(body.textContent, /token|productoId|password/i);
      assert.equal(body.htmlContent, undefined);
      return { status, body: { cancel: async () => {} } };
    }
  });
  assert.deepEqual(await send(201), { accepted: ['buyer@example.invalid'] });
  for (const [status, disposition] of [[400,'permanent'],[401,'permanent'],[429,'temporary'],[503,'ambiguous']]) {
    await assert.rejects(send(status), e => e.deliveryDisposition === disposition && !e.message.includes('example.invalid'));
  }
  assert.equal(calls, 5);
  await assert.rejects(correo.enviarReservaAceptada('bad', 'a'.repeat(24)), { deliveryDisposition: 'permanent' });
  await assert.rejects(correo.enviarReservaAceptada('buyer@example.invalid','b'.repeat(24), {
    fetchImpl: async () => { throw new Error('secret-private-response'); }
  }), e => e.deliveryDisposition === 'ambiguous' && !JSON.stringify(e).includes('secret-private'));
});
test('M9-07: SMTP temporal explícito se intenta una vez, sin retry interno ni filtrar respuesta', async t => {
  const values = { EMAIL_PROVIDER:'smtp', MAIL_FROM:'avisos@example.invalid', APP_URL:'https://mio.example.invalid',
    SMTP_HOST:'smtp.example.invalid', SMTP_PORT:'587', SMTP_USER:'synthetic', SMTP_PASSWORD:'synthetic' };
  const previous = Object.fromEntries(Object.keys(values).map(k=>[k,process.env[k]])); Object.assign(process.env,values);
  t.after(()=>{for(const[k,v]of Object.entries(previous))if(v===undefined)delete process.env[k];else process.env[k]=v;});
  let calls=0;
  await assert.rejects(correo.enviarReservaAceptada('buyer@example.invalid','a'.repeat(24), {
    createTransport:()=>({sendMail:async()=>{calls++;throw Object.assign(new Error('private SMTP reply'),{responseCode:450,command:'RCPT TO'});},close(){}})
  }),e=>e.deliveryDisposition==='temporary'&&!e.message.includes('private'));
  assert.equal(calls,1);
});
test('M9-07: bandeja DEV sólo simula correos sintéticos y mantiene guardas', async () => {
  const mailbox = require('../../scripts/dev/mailbox.cjs').createMailbox({
    MIO_DEV_PROFILE:'MIO-DEV-7.0',NODE_ENV:'test',SMTP_MODE:'simulated',APP_URL:'http://127.0.0.1:4207'
  });
  assert.deepEqual(mailbox.captureReserva('buyer@mio-dev.invalid','a'.repeat(24)),{simulated:true});
  assert.equal(mailbox.count(),1);
  assert.throws(()=>mailbox.captureReserva('real@example.com','a'.repeat(24)));
});
