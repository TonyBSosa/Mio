const {test}=require('node:test'),assert=require('node:assert/strict');
const {TikTokLogin}=require('../src/services/tiktokLoginAdapter');
const {createOAuthFlow,validReturn}=require('../src/services/tiktokOAuthFlow');
const {createOAuthRoutes}=require('../src/routes/tiktokOAuthRoutes');
const origin='https://sandbox.ngrok-free.dev',local='http://127.0.0.1:4207';
function fixture(overrides={}){
 let now=1000,calls=0;
 const adapter=new TikTokLogin({clientKey:'test-app',clientSecret:'not-real-secret',developer:'test-dev',redirectUri:origin+'/auth/tiktok/callback',now:()=>now,
 fetcher:async(url,options)=>{calls++;assert.equal(options.redirect,'error');return {ok:true,json:async()=>url.includes('/oauth/token/')?
 {access_token:'not-real-access',open_id:'stable-subject',scope:'user.info.basic,user.info.profile',...overrides.token}:{error:{code:'ok'},data:{user:{open_id:'stable-subject',union_id:'stable-union',username:'test_name',...overrides.user}}}};}});
 const flow=createOAuthFlow({adapter,publicOrigin:origin,localOrigin:local,enabled:()=>true,now:()=>now,authenticate:async assertion=>{const p=await adapter.finish(assertion);assert.equal(p.openId,'stable-subject');return {token:'session-test',rol:'cliente'};}});
 return {adapter,flow,tick:()=>now+=400000,calls:()=>calls};
}
test('OAuth server-side consume state; CSRF, scope, Open ID y replay rechazados',async()=>{
 for(const scenario of ['cookie','scope','subject','denied','expired']){
 const f=fixture(scenario==='scope'?{token:{scope:'user.info.basic'}}:scenario==='subject'?{user:{open_id:'other'}}:{}),p=f.adapter.begin();
 if(scenario==='expired')f.tick();
 await assert.rejects(f.adapter.finish({state:new URL(p.url).searchParams.get('state'),browser:scenario==='cookie'?'wrong':p.browser,code:'test',...(scenario==='denied'?{error:'denied'}:{})}));
 if(['cookie','expired','denied'].includes(scenario))assert.equal(f.calls(),0);
 await assert.rejects(f.adapter.finish({state:new URL(p.url).searchParams.get('state'),browser:p.browser,code:'test'}));
 }
});
test('completar requiere dos pruebas, conserva retorno y es de un solo uso',async()=>{
 const {flow}=fixture(),begin=flow.begin('/catalogo/507f1f77bcf86cd799439101?compras=1'),p=flow.start(begin.id);
 assert.throws(()=>flow.start(begin.id));const result=await flow.callback({state:new URL(p.url).searchParams.get('state'),code:'code'},p.browser);
 for(const input of [{id:begin.id,secret:begin.secret,proof:'wrong'},{id:begin.id,secret:'wrong',proof:result.proof}])assert.throws(()=>flow.complete(input));
 const input={id:begin.id,secret:begin.secret,proof:result.proof},complete=flow.complete(input);assert.equal(complete.token,'session-test');assert.ok(complete.volver.endsWith('?compras=1'));assert.throws(()=>flow.complete(input));
});
test('retornos externos, parámetros inyectados, expiración y flag fallan cerrado',()=>{
 for(const value of ['https://evil.test','//evil.test','/catalogo/507f1f77bcf86cd799439101?compras=1&username=victim','/admin'])assert.equal(validReturn(value),'');
 const f=fixture(),p=f.flow.begin('');f.tick();assert.throws(()=>f.flow.start(p.id));assert.throws(()=>createOAuthFlow({enabled:()=>false}).begin(''));
});
function request(port,path,headers={}){return new Promise((resolve,reject)=>{const q=require('node:http').request({hostname:'127.0.0.1',port,path,headers},r=>{let body='';r.on('data',b=>body+=b);r.on('end',()=>resolve({status:r.statusCode,headers:r.headers,body}));});q.on('error',reject);q.end();});}
test('gateway HTTPS admite solo OAuth; cookie y postMessage no exponen sesión',async t=>{
 const {flow}=fixture(),routes=createOAuthRoutes({flow,publicOrigin:origin,localOrigin:local,enabled:()=>true});
 const server=routes.publicApp.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));t.after(()=>server.close());
 const port=server.address().port,headers={Host:new URL(origin).host,'X-Forwarded-Proto':'https'};
 assert.equal((await request(port,'/health')).status,403);
 for(const path of ['/api/auth/me','/api/cabina','/simulation/login','/.env','/__dev/health','/api/tunnels','/api/usuarios','/auth/session'])assert.equal((await request(port,path,headers)).status,404,path);
 const begin=flow.begin(''),start=await request(port,'/auth/tiktok/start?flow='+begin.id,headers),cookie=start.headers['set-cookie'][0];
 assert.match(cookie,/HttpOnly/);assert.match(cookie,/Secure/);assert.match(cookie,/SameSite=Lax/);
 const state=new URL(start.headers.location).searchParams.get('state');
 const done=await request(port,'/auth/tiktok/callback?state='+state+'&code=test',{...headers,Cookie:cookie.split(';')[0]});
 assert.equal(done.status,200);assert.ok(done.body.includes(local));assert.ok(!done.body.includes('session-test'));assert.ok(!done.body.includes('not-real-access'));assert.match(done.headers['content-security-policy'],/nonce-/);
});
test('rutas locales exigen Origin exacto',async t=>{
 const express=require('express'),{flow}=fixture(),app=express();app.use(createOAuthRoutes({flow,publicOrigin:origin,localOrigin:local,enabled:()=>true}).local);
 const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));t.after(()=>server.close());const base='http://127.0.0.1:'+server.address().port;
 for(const Origin of ['https://evil.test',local+'/other'])assert.equal((await fetch(base+'/begin',{method:'POST',headers:{Origin,'Content-Type':'application/json'},body:'{}'})).status,403);
 assert.equal((await fetch(base+'/begin',{method:'POST',headers:{Origin:local,'Content-Type':'application/json'},body:'{}'})).status,200);
});

test('7.8: vínculo exige mismo usuario/sesión, propósito, dos secretos, expiración y consumo único',async()=>{
 let now=1000,linked=0;
 const actor={usuarioId:'user-a',sid:'session-a',cv:null,rol:'vendedor'};
 const flow=createOAuthFlow({enabled:()=>true,publicOrigin:origin,localOrigin:local,now:()=>now,
 adapter:{begin:()=>({url:'https://provider.test?state='+now})},prepareLink:async()=>({verified:true}),
 linkAccount:async()=>{linked++;return {linked:true};},authenticate:async()=>({token:'login'})});
 const begin=flow.begin('',actor),start=flow.start(begin.id),done=await flow.callback({state:new URL(start.url).searchParams.get('state')});
 const input={id:begin.id,secret:begin.secret,proof:done.proof};assert.equal(linked,0);
 for(const context of [undefined,{...actor,usuarioId:'other'},{...actor,sid:'other'},{...actor,rol:'cliente'}]) assert.throws(()=>flow.complete(input,context));
 assert.throws(()=>flow.complete({...input,proof:'wrong'},actor));assert.throws(()=>flow.complete({...input,secret:'wrong'},actor));
 assert.deepEqual(await flow.complete(input,actor),{linked:true});assert.equal(linked,1);assert.throws(()=>flow.complete(input,actor));
 now++;const expired=flow.begin('',actor),p=flow.start(expired.id),q=await flow.callback({state:new URL(p.url).searchParams.get('state')});
 now+=61000;assert.throws(()=>flow.complete({id:expired.id,secret:expired.secret,proof:q.proof},actor));assert.equal(linked,1);
});

test('perfil LIVE usa scope separado y ambas pruebas; no puede convertirse en login o vínculo ni cambiar sujeto/sesión',async()=>{
  let completed=0,basic=0;
  const context={usuarioId:'seller',sid:'session',cv:'version',rol:'vendedor',purpose:'live-profile',identityId:'identity',identityRevision:2};
  const flow=createOAuthFlow({enabled:()=>true,publicOrigin:origin,localOrigin:local,
    adapter:{begin:()=>{basic++;return {url:'https://provider.test?state=basic'};}},
    authenticate:async()=>assert.fail('No es login'),prepareLink:async()=>assert.fail('No es vínculo'),
    profile:{adapter:{begin:()=>({url:'https://provider.test?state=profile'})},authenticate:async()=>({openId:'same-subject'}),
      complete:async claim=>{assert.equal(claim.openId,'same-subject');completed++;return {profileAuthorized:true};}}});
  const begin=flow.begin('',context),start=flow.start(begin.id);
  assert.equal(basic,0);
  const result=await flow.callback({state:new URL(start.url).searchParams.get('state')});
  const input={id:begin.id,secret:begin.secret,proof:result.proof};
  for(const other of [undefined,{...context,purpose:undefined},{...context,sid:'other'},
    {...context,identityId:'other'},{...context,identityRevision:3},{...context,cv:'other'},{...context,rol:'cliente'}]) assert.throws(()=>flow.complete(input,other));
  assert.throws(()=>flow.complete({...input,proof:'wrong'},context));
  assert.deepEqual(await flow.complete(input,context),{profileAuthorized:true});assert.equal(completed,1);
  assert.throws(()=>flow.complete(input,context));
});
