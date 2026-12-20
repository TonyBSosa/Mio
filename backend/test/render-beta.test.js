const { test } = require('node:test');
const assert = require('node:assert/strict');
const settings = require('../src/config/renderBetaConfig');
const environment = () => ({ MIO_BETA_PROFILE:'render-sandbox',NODE_ENV:'production',COMMERCE_ENABLED:'true',
  MIO_BETA_ALLOWED_EMAILS:'buyer@example.invalid,seller@example.invalid,admin@example.invalid',
  ACCOUNT_ROLE_SWITCHING_ENABLED:'false',RESERVAS_PRUEBA_HABILITADAS:'false',TRUST_PROXY_HOPS:'1',
  APP_URL:settings.WEB,CORS_ORIGINS:settings.WEB,MIO_BETA_DB_HOST:'synthetic.mongodb.net',
  MONGO_URI:'mongodb+srv://synthetic:synthetic@synthetic.mongodb.net/mio_staging?retryWrites=true&w=majority',
  JWT_SECRET:'synthetic-beta-secret-which-is-at-least-forty-eight-characters',
  EMAIL_PROVIDER:'brevo',BREVO_API_KEY:'synthetic-brevo',MAIL_FROM:'beta@example.invalid',BREVO_CLICK_TRACKING_DISABLED:'true',
  SUPABASE_URL:'https://synthetic.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'synthetic-server-only',SUPABASE_COMPROBANTES_BUCKET:'comprobantes',
  TIKTOK_SANDBOX_LOGIN_ENABLED:'true',TIKTOK_SANDBOX_CONFIRMED:'true',TIKTOK_TARGET_USER_CONFIRMED:'true',
  TIKTOK_CLIENT_KEY:'synthetic-app',TIKTOK_CLIENT_SECRET:'synthetic-secret',TIKTOK_DEVELOPER_NAMESPACE:'synthetic-developer',
  TIKTOK_REDIRECT_URI:settings.API+'/auth/tiktok/callback',MIO_OAUTH_UNTIL:String(Date.now()+3600000) });

test('Render permite observación independiente con experimentos apagados y conserva OAuth/comercio existentes',()=>{
  const env={...environment(),TIKTOK_LIVE_OBSERVATION_ENABLED:'true',TIKTOK_LIVE_ACCESS_CONFIRMED:'true',
    LIVE_CAPTURE_MODE:'off',LIVE_PURCHASE_DETECTION_ENABLED:'false'};
  const config=settings.configuration(env);
  assert.equal(config.database,'mio_staging');assert.equal(settings.enabled(config,env),true);
  assert.equal(settings.configuration({...env,TIKTOK_LIVE_RESERVATIONS_ENABLED:'true'}).database,'mio_staging');
  for(const patch of [{TIKTOK_LIVE_OBSERVATION_ENABLED:'false'},{TIKTOK_LIVE_ACCESS_CONFIRMED:'false'},{LIVE_CAPTURE_MODE:'tiktok'},{BUYER_CART_ENABLED:'true'},{BUYER_LINKING_MODE:'experimental'}])assert.throws(()=>settings.configuration({...env,TIKTOK_LIVE_RESERVATIONS_ENABLED:'true',...patch}));
  assert.throws(()=>settings.configuration({...env,TIKTOK_LIVE_RESERVATIONS_ENABLED:'TRUE'}));
  assert.throws(()=>settings.configuration({...env,LIVE_PURCHASE_DETECTION_ENABLED:'true'}));
  assert.throws(()=>settings.configuration({...env,TIKTOK_LIVE_ACCESS_CONFIRMED:'false'}));
});

test('Render beta: recursos staging existentes y comercio con participantes explícitos, sin experimentos',()=>{
  const env=environment(),snapshot=JSON.stringify(env),config=settings.configuration(env);
  assert.equal(config.database,'mio_staging');assert.equal(config.oauth.localOrigin,settings.WEB);
  assert.equal(settings.enabled(config,env),true);assert.equal(JSON.stringify(env),snapshot);
  const {configuration}=require('../src/scripts/inicializarMongo');
  assert.equal(configuration({NODE_ENV:'test',COMMERCE_ENABLED:'false',MIO_DB_INIT_DATABASE:'mio_staging',
    MIO_DB_INIT_HOST:env.MIO_BETA_DB_HOST,MIO_DB_INIT_URI:env.MONGO_URI},['--initialize','mio_staging']).database,'mio_staging');
  for (const patch of [{MONGO_URI:env.MONGO_URI.replace('mio_staging','mio_prod')},{MONGO_URI:env.MONGO_URI.replace('mio_staging','mio_prod_v2')},{MIO_BETA_DB_HOST:'other.mongodb.net'},
    {MONGO_URI:env.MONGO_URI+'&tls=false'},{APP_URL:'https://localhost:4200'},{CORS_ORIGINS:'*'},
    {MIO_BETA_PROFILE:'typo'},{MIO_DEV_PROFILE:'DEV'},{COMMERCE_ENABLED:'TRUE'},
    {MIO_BETA_ALLOWED_EMAILS:''},{MIO_BETA_ALLOWED_EMAILS:'*'},{MIO_BETA_ALLOWED_EMAILS:'buyer@example.invalid,'},
    {ACCOUNT_ROLE_SWITCHING_ENABLED:'true'},{RESERVAS_PRUEBA_HABILITADAS:'true'},{BUYER_TIKTOK_LOGIN_ENABLED:'true'},
    {LIVE_CAPTURE_MODE:'simulated'},{LIVE_PURCHASE_DETECTION_ENABLED:'true'},{BUYER_LINKING_MODE:'experimental'},
    {BUYER_CART_ENABLED:'true'},{LIVE_CATALOG_POLICY_ENABLED:'true'},{TRUST_PROXY_HOPS:'true'},
    {JWT_SECRET:'short'},{SUPABASE_COMPROBANTES_BUCKET:'comprobantes-v2'},{BREVO_CLICK_TRACKING_DISABLED:'false'}])
    assert.throws(()=>settings.configuration({...env,...patch}));
});

test('Render beta: Sandbox explícito, callback estático, apagado y vencimiento no inutilizan otras API',()=>{
  const env=environment(),config=settings.configuration(env);
  for(const patch of [{TIKTOK_SANDBOX_CONFIRMED:'false'},{TIKTOK_TARGET_USER_CONFIRMED:'false'},
    {TIKTOK_CLIENT_SECRET:''},{TIKTOK_REDIRECT_URI:env.TIKTOK_REDIRECT_URI+'?key=private'},
    {TIKTOK_REDIRECT_URI:'https://synthetic.ngrok-free.app/auth/tiktok/callback'},
    {MIO_OAUTH_UNTIL:String(Date.now()+25*3600000)},{TIKTOK_SANDBOX_LOGIN_ENABLED:'typo'}])
    assert.throws(()=>settings.configuration({...env,...patch}));
  assert.doesNotThrow(()=>settings.configuration({...env,MIO_OAUTH_UNTIL:String(Date.now()+24*3600000)}));
  assert.equal(settings.enabled(config,{...env,TIKTOK_SANDBOX_LOGIN_ENABLED:'false'}),false);
  assert.equal(settings.enabled(config,env,config.oauth.until+1),false);
  assert.doesNotThrow(()=>settings.configuration(env,config.oauth.until+1));
  assert.equal(settings.configuration({...env,TIKTOK_SANDBOX_LOGIN_ENABLED:'false',TIKTOK_CLIENT_SECRET:''}).oauth,null);
});

test('Render beta: lista exacta por correo; administrador no obtiene excepción implícita',()=>{
  const env=environment();
  assert.equal(settings.accountAllowed({email:' BUYER@example.invalid ',rol:'cliente'},env),true);
  assert.equal(settings.accountAllowed({email:'outsider@example.invalid',rol:'admin'},env),false);
  assert.equal(settings.accountAllowed({authenticationMode:'external',rol:'cliente'},env),true);
  assert.equal(settings.accountAllowed({authenticationMode:'external',rol:'vendedor'},env),true);
  assert.equal(settings.accountAllowed({authenticationMode:'external',rol:'admin'},env),false);
  assert.equal(settings.accountAllowed({authenticationMode:'external',rol:'vendedor',roles:['vendedor','cliente']},env),false);
  assert.equal(settings.accountAllowed({email:'buyer@example.invalid'}, {...env,MIO_BETA_ALLOWED_EMAILS:''}),false);
  assert.deepEqual(settings.identityScope(env),{proveedor:'tiktok',namespace:'synthetic-app'});
});

test('modelo externo: admite vendedor separado, rechaza contraseña local, admin y capacidades multirrol',()=>{
  const User=require('../src/models/users');
  assert.equal(new User({nombre:'Vendedor TikTok',authenticationMode:'external',rol:'vendedor'}).validateSync(),undefined);
  for(const extra of [{rol:'admin'},{password:'no-admitida'},{roles:['vendedor','cliente']},{roles:['vendedor','admin']}])
    assert.ok(new User({nombre:'Vendedor TikTok',authenticationMode:'external',rol:'vendedor',...extra}).validateSync());
});

test('Render beta: rechaza base ajena o Mongo sin transacciones antes de leer índices',async()=>{
  const config=settings.configuration(environment());
  await assert.rejects(settings.verifyDatabase({name:'mio_prod'},config));
  await assert.rejects(settings.verifyDatabase({name:'mio_staging',db:{admin:()=>({command:async()=>({})})}},config));
});

test('arranque: diagnóstico técnico sin mensaje, stack, URI ni metadatos de errores desconocidos',()=>{
  const secret='mongodb+srv://private:PRIVATE_PASSWORD@private.invalid/mio_staging';
  const error=Object.assign(new Error(secret),{code:'INDEX_VERIFICATION_FAILED',collection:'usuarios',index:'email_present_unique'});
  assert.deepEqual(settings.startupDiagnostic(error,'beta_database_verification'),{
    phase:'beta_database_verification',code:'INDEX_VERIFICATION_FAILED',collection:'usuarios',index:'email_present_unique'});
  const unknown=settings.startupDiagnostic(Object.assign(new Error(secret),{code:secret,collection:'PRIVATE_API_KEY',index:'PRIVATE_PASSWORD'}),'application_load');
  assert.deepEqual(unknown,{phase:'application_load',code:'STARTUP_OPERATION_FAILED'});
  assert.doesNotMatch(JSON.stringify(settings.startupDiagnostic(error,'beta_database_verification')),/PRIVATE_PASSWORD|mongodb|stack/);
});

test('Render beta: OAuth comparte puerto, mantiene consentimiento, cookie segura y permisos ADM sin interceptar API',async t=>{
  const saved={...process.env};
  // La prueba usa solo su configuración sintética; no heredar perfiles ni proveedores del runner.
  const system=new Set(['SYSTEMROOT','WINDIR','PATH','PATHEXT','COMSPEC','TEMP','TMP','USERPROFILE','LOCALAPPDATA','APPDATA','HOME']);
  for(const key of Object.keys(process.env))if(!system.has(key.toUpperCase()))delete process.env[key];
  Object.assign(process.env,environment(),{
    TIKTOK_LIVE_OBSERVATION_ENABLED:'true',TIKTOK_LIVE_ACCESS_CONFIRMED:'true',
    LIVE_CAPTURE_MODE:'off',LIVE_PURCHASE_DETECTION_ENABLED:'false'});
  delete process.env.MIO_DEV_PROFILE;delete process.env.MIO_STAGING_PROFILE; // El perfil beta no hereda el perfil del runner DEV.
  t.after(()=>{for(const k of Object.keys(process.env))if(!(k in saved))delete process.env[k];Object.assign(process.env,saved);});
  t.mock.method(globalThis,'fetch',()=>assert.fail('No conectar proveedores reales'));
  const app=require('../src/expressApp');
  const server=await new Promise(r=>{const s=app.listen(0,'127.0.0.1',()=>r(s));});
  t.after(()=>new Promise(r=>{server.closeAllConnections();server.close(r);}));
  const url='http://127.0.0.1:'+server.address().port;
  const request=(route,body,extra={})=>new Promise((resolve,reject)=>{
    const req=require('node:http').request(url+route,{method:body===undefined?'GET':'POST',
      headers:{Host:new URL(settings.API).host,'X-Forwarded-Proto':'https',Origin:settings.WEB,'Content-Type':'application/json',...extra}},res=>{
      let output='';res.on('data',chunk=>output+=chunk);res.on('end',()=>resolve(new Response(output,{status:res.statusCode,headers:res.headers})));
    });req.on('error',reject);req.end(body===undefined?undefined:JSON.stringify(body));
  });
  assert.equal((await request('/')).status,200);
  assert.equal((await request('/api/auth/tiktok/status')).status,200);
  assert.equal((await request('/api/auth/tiktok/begin',{})).status,400);
  assert.equal((await request('/api/auth/tiktok/begin',{terminosAceptados:true},{Origin:'https://evil.invalid'})).status,403);
  const begin=await (await request('/api/auth/tiktok/begin',{terminosAceptados:true})).json();
  assert.equal(begin.publicOrigin,settings.API);assert.ok(begin.secret);
  assert.equal((await request('/auth/tiktok/start?flow='+begin.id,undefined,{'X-Forwarded-Proto':'http'})).status,403);
  assert.equal((await request('/auth/tiktok/start?flow='+begin.id,undefined,{Host:'evil.invalid'})).status,403);
  const start=await request('/auth/tiktok/start?flow='+begin.id);
  assert.equal(start.status,302);assert.match(start.headers.get('set-cookie'),/__Host-mio_oauth=.*HttpOnly; Secure; SameSite=Lax/);
  const provider=new URL(start.headers.get('location'));
  assert.equal(provider.hostname,'www.tiktok.com');assert.equal(provider.searchParams.get('redirect_uri'),settings.API+'/auth/tiktok/callback');
  assert.equal(provider.searchParams.get('scope'),'user.info.basic');
  assert.equal((await request('/api/auth/tiktok/link/begin',{autorizar:true,password:'synthetic'})).status,401);
  assert.equal((await request('/api/usuarios')).status,401);
  assert.equal((await request('/api/auth/tiktok/revoke',{})).status,404);
  assert.equal((await request('/api/deseos/perfil')).status,401);
  assert.equal((await request('/api/auth/tiktok/live-profile/begin',{autorizar:true})).status,401);
  const seller='507f1f77bcf86cd799439101',sid='507f1f77bcf86cd799439102',identityId='507f1f77bcf86cd799439103';
  const q=value=>({session:async()=>value,then:resolve=>Promise.resolve(value).then(resolve)});
  t.mock.method(require('../src/models/users'),'findById',()=>q({_id:seller,rol:'vendedor',estado:'activo',authenticationMode:'external',credentialVersion:'cv'}));
  t.mock.method(require('../src/models/sesion'),'findOne',()=>q({_id:sid,externalIdentityId:identityId,identityRevision:0}));
  t.mock.method(require('../src/models/identidadExterna'),'exists',async()=>true);
  t.mock.method(require('../src/models/identidadExterna'),'findOne',()=>q({_id:identityId,revision:0}));
  const Authorization='Bearer '+require('jsonwebtoken').sign({id:seller,sid,cv:'cv'},process.env.JWT_SECRET);
  assert.equal((await request('/api/auth/tiktok/live-profile/begin',{autorizar:false},{Authorization})).status,403);
  assert.equal((await request('/api/auth/tiktok/live-profile/begin',{autorizar:true,username:'victim'},{Authorization})).status,403);
  const profileBegin=await (await request('/api/auth/tiktok/live-profile/begin',{autorizar:true},{Authorization})).json();
  const profileStart=await request('/auth/tiktok/start?flow='+profileBegin.id);
  assert.equal(profileStart.status,302);
  assert.equal(new URL(profileStart.headers.get('location')).searchParams.get('scope'),'user.info.basic,user.info.profile');
  process.env.TIKTOK_SANDBOX_LOGIN_ENABLED='false';
  assert.equal((await (await request('/api/auth/tiktok/status')).json()).enabled,false);
  assert.equal((await request('/api/auth/tiktok/complete',{})).status,503);
  assert.equal((await request('/')).status,200);
});
