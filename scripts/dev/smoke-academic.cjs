const fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process');
const {root,local,load,childEnv,mongoBinary}=require('./config.cjs');
(async()=>{
  const env={...childEnv(load()),MIO_RESERVAS_MONGOD:mongoBinary,MIO_RESERVAS_SUITE:'cabina'};
  const p=spawn(process.execPath,['--test','backend/test/reservas-aisladas.test.js'],{cwd:root,env,windowsHide:true,stdio:['ignore','pipe','pipe']});
  let log='';p.stdout.on('data',b=>log+=b);p.stderr.on('data',b=>log+=b);
  const code=await new Promise((resolve,reject)=>{p.once('error',reject);p.once('close',resolve);});
  fs.writeFileSync(path.join(local,'academic-smoke.log'),log);
  if(code!==0)throw new Error('Falló el ensayo. Revisar .local/academic-smoke.log');
  console.log(JSON.stringify({academic:JSON.parse(fs.readFileSync(path.join(root,'docs/integracion/academic-flow-7.7.1.json'),'utf8')),deferred:JSON.parse(fs.readFileSync(path.join(root,'docs/integracion/deferred-flow-7.7.1.json'),'utf8'))},null,2));
})().catch(e=>{console.error(e.message);process.exitCode=1;});
