// Configuración privada local; nunca se copia a la carpeta sincronizada.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{parseEnv}=require('node:util');
const legacy=require('../dev/backup.cjs');
function prepare({mongoProfile,storageProfile,stateDir,cloudRoot,destination,toolsDir}) {
  const mongo=parseEnv(fs.readFileSync(mongoProfile,'utf8')),storage=parseEnv(fs.readFileSync(storageProfile,'utf8'));
  if(mongo.MIO_DB_INIT_DATABASE!=='mio_staging') throw Error('TARGET_REJECTED');
  const file=path.join(stateDir,'config.json');
  if(fs.existsSync(file)){
    const prior=require('./real.cjs').configuration(file);
    for(const [field,value] of Object.entries({stateDir,cloudRoot,destination,toolsDir}))
      if(path.resolve(prior[field]).toLowerCase()!==path.resolve(value).toLowerCase())throw Error('CONFIG_EXISTS_DIFFERENT_TARGET');
    return file;
  }
  const keys=path.join(stateDir,'keys'); if(!fs.existsSync(keys))legacy.privateDirectory(keys);
  const keyFile=path.join(keys,'backup.key');
  if(!fs.existsSync(keyFile))fs.writeFileSync(keyFile,crypto.randomBytes(32),{flag:'wx',mode:0o600});
  const config={mongoUri:mongo.MIO_DB_INIT_URI,mongoHost:mongo.MIO_DB_INIT_HOST,
    supabaseUrl:storage.SUPABASE_URL,supabaseProjectRef:storage.SUPABASE_STAGING_PROJECT_REF,
    supabaseKey:storage.SUPABASE_SERVICE_ROLE_KEY,bucket:storage.SUPABASE_COMPROBANTES_BUCKET,
    keyFile,stateDir,cloudRoot,destination,toolsDir,cloudProvider:'google-drive',syncWaitMs:180000};
  fs.writeFileSync(file,JSON.stringify(config,null,2),{flag:'wx',mode:0o600});
  try { require('./real.cjs').configuration(file); } catch(e) {fs.unlinkSync(file);throw e;}
  return file;
}
if(require.main===module) {
 try {if(process.argv.length!==3)throw Error('ARGUMENTS_REJECTED');prepare(JSON.parse(fs.readFileSync(process.argv[2],'utf8').replace(/^\uFEFF/,'')));console.log('CONFIGURED');}
 catch {console.error('CONFIGURATION_FAILED');process.exitCode=1;}
}
module.exports={prepare};
