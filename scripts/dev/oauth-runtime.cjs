const fs=require('node:fs'),path=require('node:path');
const {parseEnv}=require('node:util');
const {root,local}=require('./config.cjs');
const privateFile=path.join(local,'tiktok-sandbox.env');
function config(){
  if(!fs.existsSync(privateFile)) return null;
  const c=parseEnv(fs.readFileSync(privateFile,'utf8'));
  const u=new URL(c.TIKTOK_REDIRECT_URI);
  if(u.protocol!=='https:' || !/^[a-z0-9-]+\.ngrok-free\.(dev|app)$/.test(u.host) || u.pathname!=='/auth/tiktok/callback' || u.search || u.hash || u.username || u.password ||
    !c.TIKTOK_CLIENT_KEY || !c.TIKTOK_CLIENT_SECRET || !c.TIKTOK_DEVELOPER_NAMESPACE || c.NGROK_SENSITIVE_CAPTURE_DISABLED!=='true' || !Number.isFinite(Number(c.MIO_OAUTH_UNTIL)) || Number(c.MIO_OAUTH_UNTIL)>Date.now()+8*3600000+60000) throw new Error('Configuración Sandbox incompleta');
  return {clientKey:c.TIKTOK_CLIENT_KEY,clientSecret:c.TIKTOK_CLIENT_SECRET,developer:c.TIKTOK_DEVELOPER_NAMESPACE,redirectUri:u.href,
    publicOrigin:u.origin,until:Number(c.MIO_OAUTH_UNTIL),instance:c.MIO_DEV_INSTANCE};
}
async function install(app,dev){
  const c=config(); if(!c) return null;
  if(c.instance!==dev.instanceId || c.until<=Date.now()) return null;
  // Índices explícitos en la conexión exclusiva DEV antes de crear cuentas externas.
  const mongoose=require('../../backend/node_modules/mongoose');
  await require('../../backend/src/services/identityIndexes').prepareIdentityIndexes(mongoose.connection.db);
  const Identity=require('../../backend/src/models/identidadExterna'); await Identity.createCollection(); await Identity.createIndexes();
  const enabled=()=>Date.now()<c.until;
  process.env.BUYER_TIKTOK_LOGIN_ENABLED='true';
  const {TikTokLogin}=require('../../backend/src/services/tiktokLoginAdapter');
  const adapter=new TikTokLogin(c);
  const service=require('../../backend/src/services/externalIdentityService').createIdentityService({enabled,
    verifyLoginAssertion:async assertion=>{
      const p=await adapter.finish(assertion);
      return {proveedor:'tiktok',namespace:p.clientKey,openId:p.openId,username:p.username,
        ...(p.unionId?{unionNamespace:p.developer,unionId:p.unionId}:{}),
        evidence:{method:'provider_verified',reference:require('node:crypto').randomUUID(),verifiedAt:new Date()}};
    }});
  const localOrigin='http://127.0.0.1:4207';
  const flow=require('../../backend/src/services/tiktokOAuthFlow').createOAuthFlow({adapter,authenticate:a=>service.authenticate(a),prepareLink:a=>service.prepareLink(a),linkAccount:(p,c)=>service.linkAccount(p,c),enabled,publicOrigin:c.publicOrigin,localOrigin});
  const routes=require('../../backend/src/routes/tiktokOAuthRoutes').createOAuthRoutes({flow,enabled,publicOrigin:c.publicOrigin,localOrigin});
  app.use('/api/auth/tiktok',routes.local);
  const server=require('node:http').createServer(routes.publicApp);
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(3009,'127.0.0.1',resolve);});
  const expiry=setTimeout(()=>{server.close();process.env.BUYER_TIKTOK_LOGIN_ENABLED='false';},Math.max(1,c.until-Date.now()));
  expiry.unref();
  return {close:()=>{clearTimeout(expiry);return new Promise(r=>server.listening?server.close(r):r());}};
}
module.exports={config,install};
