const { test } = require('node:test');
const assert = require('node:assert/strict');
const { configuration } = require('../src/scripts/iniciarStaging');
const mongo = { MIO_DB_INIT_DATABASE:'mio_staging', MIO_DB_INIT_HOST:'synthetic.mongodb.net',
  MIO_DB_INIT_URI:'mongodb+srv://fake:fake@synthetic.mongodb.net/mio_staging?retryWrites=true&w=majority' };
const brevo = { BREVO_API_KEY:'synthetic-key', MAIL_FROM:'staging@example.com', BREVO_CLICK_TRACKING_DISABLED:'false' };
const storage = { SUPABASE_STAGING_PROJECT_REF:'abcdefghijklmnopqrst', SUPABASE_URL:'https://abcdefghijklmnopqrst.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY:'sb_secret_SYNTHETIC_ONLY_FOR_UNIT_TESTS', SUPABASE_COMPROBANTES_BUCKET:'comprobantes' };
test('staging reutiliza solo campos permitidos, no altera archivos/objetos y apaga experimentos', () => {
  const before = JSON.stringify([mongo,brevo,storage]);
  const result = configuration({ ...mongo, MIO_DEV_PROFILE:'foreign', COMMERCE_ENABLED:'false', NODE_ENV:'test', APP_URL:'https://foreign.example', CORS_ORIGINS:'*', LIVE_CAPTURE_MODE:'tiktok', BUYER_CART_ENABLED:'true' },brevo,storage);
  assert.equal(result.MONGO_URI,mongo.MIO_DB_INIT_URI); assert.equal(result.NODE_ENV,'production');
  assert.equal(result.COMMERCE_ENABLED,'true'); assert.equal(result.BREVO_CLICK_TRACKING_DISABLED,'true');
  assert.equal(result.MIO_DEV_PROFILE,undefined); assert.equal(result.MAIL_TEST_TO,undefined);
  assert.equal(result.APP_URL,'https://localhost:4200');
  assert.equal(result.MIO_STAGING_PROFILE,'MIO-STAGING-LOCAL');
  assert.equal(result.CORS_ORIGINS,'https://localhost:4200');
  assert.equal(result.PORT,'3000');
  assert.equal(result.RESERVAS_PRUEBA_HABILITADAS,'false');
  assert.equal(result.ACCOUNT_ROLE_SWITCHING_ENABLED,'false');
  assert.ok(Object.values(require('../src/config/experimentalFlags').experimentalFlags(result)).every(v=>v===false||v==='off'));
  assert.equal(JSON.stringify([mongo,brevo,storage]),before);
});
test('rechaza la nueva producción y discrepancias de host antes de conectar', () => {
  assert.throws(()=>configuration({ ...mongo, MIO_DB_INIT_DATABASE:'mio_prod_v2',
    MIO_DB_INIT_URI:mongo.MIO_DB_INIT_URI.replace('/mio_staging','/mio_prod_v2') },brevo,storage));
  assert.throws(()=>configuration({ ...mongo,MIO_DB_INIT_HOST:'other.mongodb.net' },brevo,storage));
});
test('rechaza configuración inválida de proveedores sin cargar SDK ni transportes', () => {
  assert.throws(()=>configuration(mongo,{ ...brevo,BREVO_API_KEY:'' },storage));
  assert.throws(()=>configuration(mongo,brevo,{ ...storage,SUPABASE_COMPROBANTES_BUCKET:'public' }));
  assert.equal(Object.keys(require.cache).some(p=>/[\\/](mongoose|nodemailer|@supabase)[\\/]|[\\/]expressApp\.js$/.test(p)),false);
});


test('Express 5: puerto ocupado rechaza el arranque en lugar de anunciar éxito', async t => {
  const net = require('node:net');
  const occupied = net.createServer();
  await new Promise((resolve, reject) => { occupied.once('error', reject); occupied.listen(0, '127.0.0.1', resolve); });
  t.after(() => new Promise(resolve => occupied.close(resolve)));
  const { listen } = require('../src/scripts/iniciarStaging');
  await assert.rejects(listen(require('express')(), occupied.address().port), { code: 'EADDRINUSE' });
});
test('proceso hijo permanece activo, escucha y responde HTTP con Express real', async t => {
  const { spawn } = require('node:child_process'), path = require('node:path');
  const helper = path.resolve(__dirname, '../src/scripts/iniciarStaging');
  const express = require.resolve('express');
  const code = 'const {listen}=require(process.argv[1]);const app=require(process.argv[2])();' +
    'app.get("/",(_,res)=>res.send("API MIO funcionando"));' +
    'listen(app,0).then(server=>{console.log(server.address().port);process.on("SIGTERM",()=>server.close(()=>process.exit(0)));});';
  const child = spawn(process.execPath, ['-e', code, helper, express], { windowsHide: true,
    env: Object.fromEntries(Object.entries(process.env).filter(([k]) => /^(SystemRoot|WINDIR|PATH|Path|TEMP|TMP)$/i.test(k))),
    stdio: ['ignore', 'pipe', 'pipe'] });
  const closed = new Promise(resolve => child.once('close', resolve));
  t.after(async () => { child.kill(); await closed; });
  const port = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('Escucha no iniciada')), 5000);
    child.once('error', error => { clearTimeout(timer); reject(error); });
    child.stdout.once('data', data => { clearTimeout(timer); resolve(Number(String(data).trim())); });
    child.once('exit', () => { clearTimeout(timer); reject(Error('Proceso terminó antes de escuchar')); });
  });
  assert.ok(port > 0);
  for(let i=0;i<2;i++) {
    const response = await fetch('http://127.0.0.1:' + port + '/', { signal: AbortSignal.timeout(3000) });
    assert.equal(response.status, 200); assert.equal(await response.text(), 'API MIO funcionando');
    assert.equal(child.exitCode, null);
    if(i===0) await new Promise(resolve=>setTimeout(resolve,250));
  }
});
