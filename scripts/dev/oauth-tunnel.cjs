const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{spawn}=require('node:child_process');
const {local}=require('./config.cjs');
function launch(origin,{directory=local,name='ngrok-mio-oauth.yml'}={}){
  let base=path.join(os.homedir(),'AppData/Local/ngrok/ngrok.yml');
  if(!fs.existsSync(base)){
    const packages=path.join(os.homedir(),'AppData/Local/Packages');
    for(const name of fs.readdirSync(packages).filter(n=>n.startsWith('ngrok.ngrok_'))){
      const p=path.join(packages,name,'LocalCache/Local/ngrok/ngrok.yml');if(fs.existsSync(p)){base=p;break;}
    }
  }
  const version=fs.readFileSync(base,'utf8').match(/^version:\s*["']?([23])/m)?.[1];
  if(!version) throw new Error('Configuración ngrok existente no reconocida');
  const override=path.join(directory,name);
  fs.writeFileSync(override,version==='3'?'version: 3\nagent:\n  web_addr: false\n  console_ui: false\n  inspect_db_size: 0\n  log: false\n':'version: 2\nweb_addr: false\nconsole_ui: false\ninspect_db_size: 0\nlog: false\n');
  const child=spawn('ngrok.exe',['http','http://127.0.0.1:3009','--url',origin,'--inspect=false','--config',base+','+override,'--log','false'],{windowsHide:true,stdio:'ignore'});
  child.on('error',()=>console.error('Túnel OAuth no disponible; revisar ngrok existente.'));
  return child;
}
module.exports={launch};
