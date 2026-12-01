const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {root,load}=require('./config.cjs');
(async()=>{
 load();const config=require('./oauth-runtime.cjs').config();assert.ok(config&&config.until>Date.now());
 const base='http://127.0.0.1:3007/api/auth/tiktok',origin='http://127.0.0.1:4207',checks=[];
 const local=await fetch(base+'/status').then(r=>r.json());assert.equal(local.enabled,true);checks.push('local_login_enabled');
 const headers={'ngrok-skip-browser-warning':'mio-dev'};
 const health=await fetch(config.publicOrigin+'/health',{headers,signal:AbortSignal.timeout(10000)}).then(r=>r.json());
 assert.equal(health.service,'MIO-DEV Login Kit');assert.equal(health.ready,true);assert.equal(health.liveReal,false);checks.push('real_https_gateway_ready_live_disabled');
 for(const p of ['/simulation/login','/__dev/health','/api/cabina','/api/auth/me','/api/usuarios','/api/tunnels','/.env','/auth/compare']){
 const r=await fetch(config.publicOrigin+p,{headers,signal:AbortSignal.timeout(10000)});assert.equal(r.status,404,p);
 }checks.push('private_admin_simulator_routes_not_exposed');
 const bad=await fetch(base+'/begin',{method:'POST',headers:{Origin:'https://wrong.test','Content-Type':'application/json'},body:'{}'});assert.equal(bad.status,403);checks.push('local_origin_enforced');
 const begin=await fetch(base+'/begin',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({volver:'/catalogo/507f1f77bcf86cd799439101?compras=1'})}).then(r=>r.json());
 assert.ok(begin.secret&&begin.url);const start=await fetch(begin.url,{headers,redirect:'manual'});assert.equal(start.status,302);
 const destination=new URL(start.headers.get('location'));assert.equal(destination.origin,'https://www.tiktok.com');assert.equal(destination.pathname,'/v2/auth/authorize/');
 assert.equal(destination.searchParams.get('redirect_uri'),config.redirectUri);assert.ok(destination.searchParams.get('state'));assert.ok(!destination.href.includes(begin.secret));checks.push('real_tiktok_authorize_redirect_exact_callback');
 const cookie=start.headers.get('set-cookie');assert.match(cookie,/Secure/);assert.match(cookie,/HttpOnly/);assert.match(cookie,/SameSite=Lax/);checks.push('secure_browser_cookie');
 const invalid=await fetch(config.publicOrigin+'/auth/tiktok/callback?state=invalid&code=invalid',{headers});assert.equal(invalid.status,400);checks.push('invalid_callback_rejected_before_provider');
 const report={measuredAt:new Date().toISOString(),https:'REAL_NGROK',oauthProvider:'REAL_AUTHORIZE_REDIRECT_ONLY',personalLogin:'PENDING_USER',liveReal:false,passed:checks.length,failed:0,checks};
 fs.writeFileSync(path.join(root,'docs/integracion/oauth-7.6.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
})().catch(()=>{console.error('Smoke OAuth falló; no se imprimen códigos, cookies ni perfiles');process.exitCode=1;});
