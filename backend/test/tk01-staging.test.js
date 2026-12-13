const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const settings = require('../src/config/tiktokStagingConfig');
const { TikTokLogin } = require('../src/services/tiktokLoginAdapter');
const { createOAuthFlow } = require('../src/services/tiktokOAuthFlow');
const { createOAuthRoutes } = require('../src/routes/tiktokOAuthRoutes');
const root = path.resolve(__dirname,'../..');
const raw = () => ({MIO_TIKTOK_ENV:'staging-sandbox',MIO_STAGING_ROOT:root,TIKTOK_SANDBOX_CONFIRMED:'true',
  TIKTOK_TARGET_USER_CONFIRMED:'true',NGROK_SENSITIVE_CAPTURE_DISABLED:'true',MIO_OAUTH_UNTIL:String(Date.now()+3600000),
  TIKTOK_CLIENT_KEY:'synthetic-key',TIKTOK_CLIENT_SECRET:'synthetic-secret',TIKTOK_DEVELOPER_NAMESPACE:'synthetic-developer',
  TIKTOK_REDIRECT_URI:'https://tk01.ngrok-free.dev/auth/tiktok/callback'});
const env = {MIO_STAGING_PROFILE:'MIO-STAGING-LOCAL',NODE_ENV:'production',COMMERCE_ENABLED:'true',
  ACCOUNT_ROLE_SWITCHING_ENABLED:'false',APP_URL:'https://localhost:4200',CORS_ORIGINS:'https://localhost:4200'};
test('TK-01: perfil temporal ligado al worktree, Sandbox/Target/Capture confirmados y callback HTTPS exacto',()=>{
  assert.equal(settings.configuration(raw(),{root}).localOrigin,'https://localhost:4200');
  for(const change of [{MIO_TIKTOK_ENV:'production'},{MIO_STAGING_ROOT:path.join(root,'foreign')},
    {TIKTOK_SANDBOX_CONFIRMED:'false'},{TIKTOK_TARGET_USER_CONFIRMED:'false'},{NGROK_SENSITIVE_CAPTURE_DISABLED:'false'},
    {MIO_OAUTH_UNTIL:String(Date.now()+9*3600000)},{TIKTOK_REDIRECT_URI:'http://tk01.ngrok-free.dev/auth/tiktok/callback'},
    {TIKTOK_REDIRECT_URI:'https://other.example.invalid/auth/tiktok/callback'},
    {TIKTOK_REDIRECT_URI:raw().TIKTOK_REDIRECT_URI+'?key=private'},{TIKTOK_CLIENT_SECRET:''}])
    assert.throws(()=>settings.configuration({...raw(),...change},{root}));
});
test('TK-01: fuera del staging aislado se rechaza; comercio sigue activo y experimentos apagados',()=>{
  settings.assertStaging(env,{name:'mio_staging'});
  for(const change of [{MIO_STAGING_PROFILE:undefined},{MIO_DEV_PROFILE:'DEV'},{NODE_ENV:'test'},
    {COMMERCE_ENABLED:'false'},{ACCOUNT_ROLE_SWITCHING_ENABLED:'true'},{BUYER_TIKTOK_LOGIN_ENABLED:'true'},
    {LIVE_PURCHASE_DETECTION_ENABLED:'true'},{CORS_ORIGINS:'https://other.invalid'}])
    assert.throws(()=>settings.assertStaging({...env,...change},{name:'mio_staging'}));
  assert.throws(()=>settings.assertStaging(env,{name:'mio_prod_v2'}));
});
test('TK-01: eliminación, modificación o vencimiento del perfil deshabilita el runtime',t=>{
  const tmp=path.join(root,'tmp');fs.mkdirSync(tmp,{recursive:true});
  const dir=fs.mkdtempSync(path.join(tmp,'tk01-profile-'));t.after(()=>{assert.ok(path.resolve(dir).startsWith(path.resolve(tmp)+path.sep+'tk01-profile-'));fs.rmSync(dir,{recursive:true,force:true});});
  fs.mkdirSync(path.join(dir,'.local'));
  const file=settings.filename(dir),data={...raw(),MIO_STAGING_ROOT:dir};
  fs.writeFileSync(file,Object.entries(data).map(([k,v])=>k+'='+v).join('\n'));
  const c=settings.read(dir);assert.equal(settings.current(c),true);
  assert.equal(settings.current(c,c.until+1),false);
  fs.appendFileSync(file,'\n# changed');assert.equal(settings.current(c),false);
  fs.unlinkSync(file);assert.equal(settings.current(c),false);assert.equal(settings.read(dir),null);
});
test('TK-01: solo lee índices; un índice histórico que impide cuentas sin correo bloquea el arranque',async()=>{
  const {verifyIndexes}=require('../src/services/tiktokStagingRuntime');
  const indexes={usuarios:[{key:{email:1},unique:true,partialFilterExpression:{email:{$type:'string'}}}],
    identidades_externas:[{key:{proveedor:1,namespace:1,openId:1},unique:true},{key:{proveedor:1,unionNamespace:1,unionId:1},unique:true}]};
  const db={collection:name=>({indexes:async()=>indexes[name]})};await verifyIndexes(db);
  indexes.usuarios.push({key:{email:1},unique:true});await assert.rejects(verifyIndexes(db));
});
test('TK-01: perfil básico real no necesita username; tokens no forman parte del resultado',async()=>{
  let calls=0;
  const adapter=new TikTokLogin({...settings.configuration(raw(),{root}),scopes:['user.info.basic'],profileFields:true,
    fetcher:async(url,options)=>{calls++;assert.equal(options.redirect,'error');
      if(url.includes('/token/'))return {ok:true,json:async()=>({access_token:'private-access',refresh_token:'private-refresh',open_id:'stable-subject',scope:'user.info.basic'})};
      assert.match(url,/display_name,avatar_url/);assert.ok(!url.includes('username'));assert.equal(options.headers.Authorization,'Bearer private-access');
      return {ok:true,json:async()=>({error:{code:'ok'},data:{user:{open_id:'stable-subject',display_name:'Perfil autorizado',avatar_url:'https://cdn.example.invalid/avatar.png'}}})};}});
  const p=adapter.begin();assert.equal(new URL(p.url).searchParams.get('scope'),'user.info.basic');
  const result=await adapter.finish({state:new URL(p.url).searchParams.get('state'),browser:p.browser,code:'synthetic-code'});
  assert.equal(calls,2);assert.equal(result.displayName,'Perfil autorizado');assert.equal(result.username,undefined);
  assert.doesNotMatch(JSON.stringify(result),/private-access|private-refresh|synthetic-code/);
});
test('TK-01: callback solo prepara; dos pruebas y propósito válidos consumen el alta una vez',async()=>{
  let completed=0;
  const flow=createOAuthFlow({enabled:()=>true,publicOrigin:'https://tk01.ngrok-free.dev',localOrigin:env.APP_URL,
    adapter:{begin:()=>({url:'https://provider.invalid?state=synthetic-state'})},
    authenticate:async()=>({verified:'claim'}),completeLogin:async(claim,registration)=>{assert.equal(registration.consent,true);assert.equal(registration.rol,'vendedor');completed++;return {token:'mio-token',rol:registration.rol};}});
  const begin=flow.begin('',undefined,{consent:true,rol:'vendedor'}),start=flow.start(begin.id);
  const callback=await flow.callback({state:new URL(start.url).searchParams.get('state')});assert.equal(completed,0);
  assert.throws(()=>flow.complete({id:begin.id,secret:'wrong',proof:callback.proof}));
  const input={id:begin.id,secret:begin.secret,proof:callback.proof,rol:'cliente'};
  const result=await flow.complete(input);assert.equal(result.token,'mio-token');assert.equal(result.rol,'vendedor');assert.equal(completed,1);assert.throws(()=>flow.complete(input));
});
test('TK-01: Origin, aceptación legal y superficie OAuth acotada; revocación no instalada',async t=>{
  const express=require('express');let registration;
  const routes=createOAuthRoutes({flow:{begin:(volver,context,r)=>{registration=r;return {id:'test'};}},enabled:()=>true,
    publicOrigin:'https://tk01.ngrok-free.dev',localOrigin:env.APP_URL,allowRevoke:false,requireLegalAcceptance:true,registrationRoles:['cliente','vendedor']});
  const app=express();app.use(routes.local);const server=app.listen(0,'127.0.0.1');
  await new Promise(r=>server.once('listening',r));t.after(()=>server.close());
  const base='http://127.0.0.1:'+server.address().port;
  const post=(p,body,origin=env.APP_URL)=>fetch(base+p,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(body)});
  assert.equal((await post('/begin',{})).status,400);assert.equal((await post('/begin',{terminosAceptados:true},'https://foreign.invalid')).status,403);
  assert.equal((await post('/begin',{terminosAceptados:true,terminosVersion:'attacker'})).status,200);
  assert.equal(registration.legalAcceptance.termsVersion,require('../src/config/legalConfig').TERMINOS_VERSION_ACTUAL);
  for(const role of ['cliente','vendedor']){
    assert.equal((await post('/begin',{terminosAceptados:true,rol:role})).status,200);
    assert.equal(registration.rol,role);
  }
  for(const role of ['admin','comprador',['vendedor'],null])assert.equal((await post('/begin',{terminosAceptados:true,rol:role})).status,400);
  assert.equal((await post('/revoke',{})).status,404);
});
