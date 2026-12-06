const fs=require('node:fs'),path=require('node:path'),{parseEnv}=require('node:util');
const {root,local,load}=require('./config.cjs');
const target=path.join(local,'tiktok-sandbox.env');
const command=process.argv[2];
if(command==='prepare') {
  const dev=load();
  const source=parseEnv(fs.readFileSync('D:/VANGUARDIA/MIO/MIO-TikTok-POC/.env','utf8'));
  const names=['TIKTOK_CLIENT_KEY','TIKTOK_CLIENT_SECRET','TIKTOK_DEVELOPER_NAMESPACE','TIKTOK_REDIRECT_URI'];
  if(names.some(k=>!source[k]||/COMPLETAR|PLACEHOLDER/.test(source[k]))) throw new Error('Credenciales Sandbox incompletas; no se imprimen valores');
  if(!process.argv.includes('--capture-confirmed')) throw new Error('Requiere confirmar Full Capture OFF y Target User vigente');
  const values=Object.fromEntries(names.map(k=>[k,source[k]]));
  Object.assign(values,{NGROK_SENSITIVE_CAPTURE_DISABLED:'true',MIO_DEV_INSTANCE:dev.instanceId,MIO_OAUTH_UNTIL:String(Date.now()+8*3600000)});
  fs.writeFileSync(target,Object.entries(values).map(([k,v])=>k+'='+JSON.stringify(v)).join('\n')+'\n',{mode:0o600});
  require('./oauth-runtime.cjs').config();
  console.log('Sandbox configurado en archivo privado MIO-DEV por 8 horas. POC intacta. Reinicia DEV.');
} else if(command==='off') {
  if(fs.existsSync(target)) fs.unlinkSync(target);
  console.log('OAuth deshabilitado. Reinicia MIO-DEV para cerrar el gateway y el túnel.');
} else if(command==='status') {
  const c=require('./oauth-runtime.cjs').config();
  console.log(JSON.stringify({configured:!!c,active:!!c&&c.until>Date.now(),redirectUri:c?.redirectUri,localOrigin:'http://127.0.0.1:4207',gateway:3009,liveReal:false}));
} else throw new Error('Comando OAuth desconocido');
