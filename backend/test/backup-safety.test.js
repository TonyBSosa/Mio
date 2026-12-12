const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const {spawnSync}=require('node:child_process');
const backup=require('../../scripts/dev/backup.cjs');
function temporary(t) {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'mio-m905-unit-'));
  t.after(()=>{
    const absolute=path.resolve(root);
    assert.equal(path.dirname(absolute),path.resolve(os.tmpdir()));
    assert(path.basename(absolute).startsWith('mio-m905-unit-'));
    fs.rmSync(absolute,{recursive:true,force:true});
  });
  return root;
}
test('configuración rechaza producción, secretos heredados y entornos ajenos',()=>{
 const good={NODE_ENV:'test',COMMERCE_ENABLED:'false',MIO_BACKUP_TOOLS_DIR:os.tmpdir(),MIO_BACKUP_KEY_FILE:path.join(os.tmpdir(),'separate.key')};
 assert.equal(backup.localConfig(good).keyFile,good.MIO_BACKUP_KEY_FILE);
 for(const override of [{NODE_ENV:'production'},{COMMERCE_ENABLED:'true'},{MONGO_URI:'mongodb+srv://secret:private@host/prod'},{JWT_SECRET:'PRIVADO'},{SUPABASE_SERVICE_ROLE_KEY:'PRIVADO'},{SMTP_PASSWORD:'PRIVADO'},{TIKTOK_CLIENT_SECRET:'PRIVADO'},{MIO_DEV_PROFILE:'otro'}])
   assert.throws(()=>backup.localConfig({...good,...override}),{code:'ENVIRONMENT_REJECTED'});
});
test('solo acepta bases sintéticas y distingue fuente de destino',()=>{
 const run='1234567890abcdef';
 assert.equal(backup.database('mio_pruebas_m905_restore_'+run,'restore'),'mio_pruebas_m905_restore_'+run);
 for(const name of ['main','mio_prod_v2','mio_staging','admin','mio_pruebas_integracion7','mio_pruebas_m905_source_'+run,'mio_pruebas_m905_restore_x','mio_pruebas_m905_restore_'+run+'.admin'])
   assert.throws(()=>backup.database(name,'restore'),{code:'DATABASE_REJECTED'});
});
test('rechaza respaldos dentro de cualquier checkout y rutas con traversal',t=>{
 const root=temporary(t),repo=path.join(root,'repo');fs.mkdirSync(repo);fs.writeFileSync(path.join(repo,'.git'),'gitdir: fixture');
 assert.throws(()=>backup.outsideGit(path.join(repo,'backups','new')),{code:'PATH_REJECTED'});
 for(const ref of ['../.env','private/../../secret.webp','public/.env','private/receipt.txt','C:/private/a.webp','public//a.webp'])
   assert.throws(()=>backup.safeAsset(root,ref),{code:'ASSET_PATH_REJECTED'});
 assert.equal(backup.safeAsset(root,'private/abc/receipt.webp'),path.join(root,'private','abc','receipt.webp'));
});
test('el cifrado autentica contenido y nonce; la clave equivocada o un byte alterado se rechaza',()=>{
 const key=crypto.randomBytes(32),data=Buffer.from('M905: documento e imagen privados');
 const a=backup.seal(data,key),b=backup.seal(data,key);assert.notDeepEqual(a,b);
 assert.deepEqual(backup.unseal(a,key),data);assert(!a.includes(data));
 assert.throws(()=>backup.unseal(a,crypto.randomBytes(32)),{code:'INTEGRITY_FAILED'});
 for(const position of [0,13,a.length-1]){const corrupt=Buffer.from(a);corrupt[position]^=1;assert.throws(()=>backup.unseal(corrupt,key),{code:'INTEGRITY_FAILED'});}
});
test('una clave dentro del paquete o con longitud incorrecta no es válida',t=>{
 const root=temporary(t),dir=path.join(root,'backup');fs.mkdirSync(dir);
 const inside=path.join(dir,'key');fs.writeFileSync(inside,crypto.randomBytes(32));
 assert.throws(()=>backup.keyFrom(inside,dir),{code:'KEY_LOCATION_REJECTED'});
 if(process.platform==='win32')assert.throws(()=>backup.keyFrom(inside.toUpperCase(),dir),{code:'KEY_LOCATION_REJECTED'});
 const invalid=path.join(root,'key');fs.writeFileSync(invalid,'no-es-una-clave');
 assert.throws(()=>backup.keyFrom(invalid,dir),{code:'KEY_INVALID'});
});
test('un paquete incompleto no crea destino ni invoca restauración',async t=>{
 const root=temporary(t),pkg=path.join(root,'broken'),files=path.join(root,'must-not-exist');
 fs.mkdirSync(pkg);fs.writeFileSync(path.join(pkg,'0000.enc'),crypto.randomBytes(100));
 const key=path.join(root,'key');fs.writeFileSync(key,crypto.randomBytes(32));
 await assert.rejects(backup.restore({backupDir:pkg,target:'mio_pruebas_m905_restore_1234567890abcdef',confirm:'mio_pruebas_m905_restore_1234567890abcdef',
   files,config:{keyFile:key,tools:root}}));
 assert(!fs.existsSync(files));
});
test('confirmación y nombre incorrectos se rechazan antes de abrir archivos o conectar',async()=>{
 await assert.rejects(backup.restore({target:'mio_prod_v2',confirm:'mio_prod_v2'}),{code:'DATABASE_REJECTED'});
 await assert.rejects(backup.restore({target:'mio_pruebas_m905_restore_1234567890abcdef',confirm:'otro'}),{code:'CONFIRMATION_REQUIRED'});
 await assert.rejects(backup.backup({source:'mio_pruebas_m905_source_1234567890abcdef',confirm:'otro'}),{code:'CONFIRMATION_REQUIRED'});
});
test('no acepta archivos extra que no correspondan a referencias comerciales',async t=>{
 const root=temporary(t),config=path.join(root,'assets.json');
 fs.writeFileSync(config,JSON.stringify({root,files:[{path:'public/secret.webp',kind:'product',reference:'no-se-usa',visibility:'public'}]}));
 const db={collection:()=>({find:()=>({toArray:async()=>[]})})};
 await assert.rejects(backup.assetInventory(db,config),{code:'ASSET_SET_MISMATCH'});
});
test('CLI falla con registro JSON seguro, código de salida y sin imprimir secretos',()=>{
 const child=spawnSync(process.execPath,[path.resolve(__dirname,'../../scripts/dev/backup.cjs'),'restore','--drop','true'],
   {encoding:'utf8',windowsHide:true,timeout:5000,env:{...backup.cleanEnv(),NODE_ENV:'production',MONGO_URI:'mongodb+srv://PRIVADO:PRIVADO@private/prod'}});
 assert.ifError(child.error);assert.equal(child.status,1);
 assert.doesNotMatch(child.stdout+child.stderr,/PRIVADO|mongodb|stack|private\/prod/);
 const records=child.stderr.trim().split(/\r?\n/).filter(Boolean).map(s=>JSON.parse(s));
 assert.equal(records[0].component,'backup');assert.equal(records[0].event,'backup_failed');assert.equal(records.at(-1).code,'ENVIRONMENT_REJECTED');
});
