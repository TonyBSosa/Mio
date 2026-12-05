const fs = require('node:fs');
const path = require('node:path');
const { parseEnv } = require('node:util');
const settings = require('../../backend/src/config/tiktokStagingConfig');
const root = fs.realpathSync(path.resolve(__dirname, '../..'));
async function main(args = process.argv.slice(2)) {
  if (!fs.statSync(path.join(root, '.git')).isFile()) throw new Error('Worktree independiente requerido');
  const command = args[0];
  if (command === 'prepare') {
    const allowed = ['prepare','--source','--sandbox-confirmed','--target-user-confirmed','--capture-confirmed'];
    const sourceAt = args.indexOf('--source');
    if (sourceAt < 1 || !args[sourceAt + 1] || args.some((a,i) => i !== sourceAt + 1 && !allowed.includes(a)) ||
        !['--sandbox-confirmed','--target-user-confirmed','--capture-confirmed'].every(flag => args.includes(flag)))
      throw new Error('Confirmaciones Sandbox, Target User y Full Capture OFF requeridas');
    const source = parseEnv(fs.readFileSync(path.resolve(args[sourceAt + 1]), 'utf8'));
    const values = Object.fromEntries(['TIKTOK_CLIENT_KEY','TIKTOK_CLIENT_SECRET','TIKTOK_DEVELOPER_NAMESPACE','TIKTOK_REDIRECT_URI'].map(k => [k,source[k]]));
    Object.assign(values,{MIO_TIKTOK_ENV:'staging-sandbox',MIO_STAGING_ROOT:root.replaceAll('\\','/'),
      TIKTOK_SANDBOX_CONFIRMED:'true',TIKTOK_TARGET_USER_CONFIRMED:'true',NGROK_SENSITIVE_CAPTURE_DISABLED:'true',
      MIO_OAUTH_UNTIL:String(Date.now()+8*3600000)});
    settings.configuration(values,{root});
    fs.mkdirSync(path.join(root,'.local'),{recursive:true});
    fs.writeFileSync(settings.filename(root),Object.entries(values).map(([k,v])=>k+'='+JSON.stringify(v)).join('\n')+'\n',{flag:'wx',mode:0o600});
    console.log('Perfil TK-01 privado preparado por 8 horas. Reinicia únicamente staging.');
  } else if (command === 'off' && args.length === 1) {
    if (fs.existsSync(settings.filename(root))) fs.unlinkSync(settings.filename(root));
    console.log('Perfil TK-01 deshabilitado; gateway y túnel propios se cerrarán.');
  } else if (command === 'status' && args.length === 1) {
    const c = settings.read(root);
    console.log(JSON.stringify({configured:!!c,active:settings.current(c),callback:c?.redirectUri,expiresAt:c?new Date(c.until).toISOString():null,ui:'https://localhost:4200',gateway:3009,live:false}));
  } else if (command === 'tunnel' && args.length === 1) {
    const c = settings.read(root); if (!settings.current(c)) throw new Error('Perfil no vigente');
    const child = require('../dev/oauth-tunnel.cjs').launch(c.publicOrigin,{directory:path.join(root,'.local'),name:'ngrok-staging-oauth.yml'});
    let stopping=false;
    const stop=()=>{stopping=true;if(child.exitCode===null)child.kill();};
    const interval=setInterval(()=>{if(!settings.current(c))stop();},1000);
    process.once('SIGINT',stop);process.once('SIGTERM',stop);
    try { await new Promise((resolve,reject)=>{child.once('close',code=>code===0||stopping?resolve():reject(new Error('Túnel no iniciado')));child.once('error',reject);}); }
    finally { clearInterval(interval);process.removeListener('SIGINT',stop);process.removeListener('SIGTERM',stop);stop(); }
  } else throw new Error('Comando TK-01 inválido');
}
if (require.main === module) main().catch(()=>{console.error('TK01_CONFIG_FAILED: revisa perfil, confirmaciones y ngrok existente; no se imprimen credenciales.');process.exitCode=1;});
module.exports={main};
