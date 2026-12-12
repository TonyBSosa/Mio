const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const express = require('express');
const { createMailbox, removeAccess } = require('../../scripts/dev/mailbox.cjs');
const config = { MIO_DEV_PROFILE:'MIO-DEV-7.0', NODE_ENV:'test', SMTP_MODE:'simulated', STORAGE_MODE:'simulated', APP_URL:'http://127.0.0.1:4207' };
const recovery = 'a'.repeat(64), verification = 'b'.repeat(24)+'.'+'c'.repeat(64);
test('mailbox: perfil, destinatarios, tipos, límites, fechas y limpieza', () => {
  for (const change of [{NODE_ENV:'production'},{SMTP_MODE:'real'},{APP_URL:'https://example.invalid'},{MIO_DEV_PROFILE:'other'}]) assert.throws(()=>createMailbox({...config,...change}));
  const box = createMailbox(config,{now:()=>1000});
  for (const email of ['a@example.com','a@mio-dev.invalid.evil','<script>@mio-dev.invalid']) assert.throws(()=>box.capture('recovery',email,recovery));
  assert.throws(()=>box.capture('unknown','a@mio-dev.invalid',recovery));
  assert.throws(()=>box.capture('verification','a@mio-dev.invalid',recovery));
  for(let i=0;i<101;i++)box.capture('recovery',`user${i}@mio-dev.invalid`,recovery);
  assert.equal(box.count(),100);box.clear();assert.equal(box.count(),0);
});
test('mailbox: HTTP privado, origen/Host, enlaces y capacidad tras reinicio', async t => {
  let now = 1000;
  const box = createMailbox(config,{now:()=>now});
  box.capture('verification','new@mio-dev.invalid',verification,{expiresAt:new Date(2000)});
  box.capture('recovery','buyer@mio-dev.invalid',recovery,{expiresAt:new Date(3000)});
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mio-mailbox-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const close = box.publish(dir,'synthetic-instance');
  t.after(close);
  const access=JSON.parse(fs.readFileSync(path.join(dir,'mailbox-access.json'),'utf8'));
  const app=express();box.mount(app);
  const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
  t.after(()=>new Promise(r=>server.close(r)));
  const base=`http://127.0.0.1:${server.address().port}/__dev/mailbox`;
  // Native HTTP preserves the explicit Host while the fixture uses an ephemeral port.
  const get=(suffix='',headers={})=>new Promise((resolve,reject)=>{
    const request=require('node:http').get(base+suffix,{headers:{Host:'127.0.0.1:3007',...headers}},response=>{
      let raw='';response.setEncoding('utf8');response.on('data',chunk=>raw+=chunk);
      response.on('end',()=>resolve({status:response.statusCode,headers:{get:key=>response.headers[key]??null},text:async()=>raw,json:async()=>JSON.parse(raw)}));
    });request.on('error',reject);
  });
  assert.equal((await get('/messages')).status,403);
  const auth={Authorization:'Bearer '+access.capability};
  assert.equal((await get('/messages?access='+access.capability)).status,403);
  assert.equal((await get('/messages',{...auth,Host:'evil.invalid'})).status,403);
  assert.equal((await get('/messages',{...auth,Origin:'https://evil.invalid'})).status,403);
  assert.equal((await get('/messages',{...auth,'Sec-Fetch-Site':'cross-site'})).status,403);
  assert.equal((await get('/messages',{Authorization:'Bearer '+'d'.repeat(64)})).status,403);
  const page=await get();const html=await page.text();
  assert.equal(page.headers.get('cache-control'),'no-store');assert.equal(page.headers.get('referrer-policy'),'no-referrer');
  assert.equal(html.includes(verification),false);assert.equal(html.includes(access.capability),false);
  assert.ok(page.headers.get('content-security-policy').includes("frame-ancestors 'none'"));
  const script=await (await get('/client.js')).text();
  new (require('node:vm').Script)(script);
  assert.equal(script.includes(access.capability),false);
  const response=await get('/messages',{...auth,Origin:'http://127.0.0.1:3007'});
  assert.equal(response.headers.get('access-control-allow-origin'),null);
  const raw=await response.text();assert.ok(raw.startsWith('['),'expected mailbox JSON, status '+response.status);const messages=JSON.parse(raw);assert.equal(messages.length,2);
  assert.equal(messages[0].type,'recovery');
  for(const message of messages){const url=new URL(message.url);assert.equal(url.origin,config.APP_URL);assert.equal(url.search,'');assert.ok(url.hash.startsWith('#token='));}
  now=4000;const expiredResponse=await get('/messages',auth);assert.equal(expiredResponse.status,200,'expiry response');assert.ok((await expiredResponse.json()).every(m=>m.expired));
  close();assert.equal(box.count(),0);assert.equal((await get('/messages',auth)).status,403);
  const restarted=createMailbox(config);const shutdown=restarted.publish(dir,'synthetic-instance');
  assert.notEqual(JSON.parse(fs.readFileSync(path.join(dir,'mailbox-access.json'))).capability,access.capability);shutdown();
});
test('mailbox: adaptador existente captura ambos contratos sin SMTP', async t => {
  const mail=require.resolve('../src/services/correoService');const previous=require.cache[mail];
  const storage=require.resolve('../src/services/comprobanteStorage');const oldStorage=require.cache[storage];
  t.after(()=>{if(previous)require.cache[mail]=previous;else delete require.cache[mail];if(oldStorage)require.cache[storage]=oldStorage;else delete require.cache[storage];});
  const adapter=require('../../scripts/dev/adapters.cjs').install(config);
  const correo=require(mail);
  await correo.enviarVerificacion('new@mio-dev.invalid',verification);
  await correo.enviarRecuperacion('buyer@mio-dev.invalid',recovery);
  assert.equal(adapter.counts().simulatedMail,2);
  await correo.enviarReservaAceptada('buyer@mio-dev.invalid', 'a'.repeat(24));
  assert.equal(adapter.counts().simulatedMail,3);
  await assert.rejects(()=>correo.enviarReservaAceptada('real@example.com','a'.repeat(24)));
  await assert.rejects(()=>correo.enviarVerificacion('real@example.com',verification));
  await assert.rejects(()=>correo.enviarIntento());adapter.clear();assert.equal(adapter.counts().simulatedMail,0);
});
test('mailbox: montaje exclusivo del wrapper DEV', () => {
  const root=path.resolve(__dirname,'../..');
  for(const name of ['backend/src/expressApp.js','backend/server.js','scripts/dev/oauth-runtime.cjs'])
    assert.doesNotMatch(fs.readFileSync(path.join(root,name),'utf8'),/mailbox/);
});
test('mailbox: limpieza del supervisor conserva marcadores de otra instancia', t => {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mio-mailbox-cleanup-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const file=path.join(dir,'mailbox-access.json');
  fs.writeFileSync(file,JSON.stringify({instanceId:'other'}));
  removeAccess(dir,'own');assert.ok(fs.existsSync(file));
  removeAccess(dir,'other');assert.equal(fs.existsSync(file),false);
  removeAccess(dir,'other');
});
