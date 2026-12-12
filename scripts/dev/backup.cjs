// Ensayo local: herramientas oficiales, datos sintéticos y destino nuevo. Sin dotenv ni proveedores.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { spawn, execFileSync } = require('node:child_process');
const mongoose = require('../../backend/node_modules/mongoose');
const log = require('../../backend/src/services/operationalLog');
const PORT = 27189, MAX = 64 * 1024 * 1024;
class BackupError extends Error { constructor(code) { super('Operación de respaldo no completada'); this.code = code; } }
const fail = code => { throw new BackupError(code); };
const sha = data => crypto.createHash('sha256').update(data).digest('hex');
const cleanEnv = () => Object.fromEntries(Object.entries(process.env).filter(([k]) => /^(SystemRoot|WINDIR|PATH|TEMP|TMP|COMSPEC|PATHEXT)$/i.test(k)));
function database(name, kind) {
  if (!new RegExp('^mio_pruebas_m905_' + kind + '_[a-f0-9]{12,32}$').test(name || '')) fail('DATABASE_REJECTED');
  return name;
}
function localConfig(env = process.env) {
  if (env.NODE_ENV !== 'test' || env.COMMERCE_ENABLED !== 'false' ||
      Object.entries(env).some(([k,v]) => v && /^(MONGO_URI|MIO_DEV_PROFILE|JWT_SECRET|SUPABASE_|SMTP_|BREVO_|TIKTOK_)/.test(k)))
    fail('ENVIRONMENT_REJECTED');
  return { tools: path.resolve(env.MIO_BACKUP_TOOLS_DIR || fail('TOOLS_REQUIRED')), keyFile: env.MIO_BACKUP_KEY_FILE || fail('KEY_REQUIRED') };
}
function outsideGit(file) {
  const absolute = path.resolve(file);
  let current = absolute;
  while (!fs.existsSync(current)) { const parent = path.dirname(current); if (parent === current) break; current = parent; }
  for (let p = current;; p = path.dirname(p)) {
    if (fs.lstatSync(p).isSymbolicLink() || fs.existsSync(path.join(p, '.git'))) fail('PATH_REJECTED');
    if (path.dirname(p) === p) break;
  }
  return absolute;
}
function privateDirectory(dir) {
  outsideGit(dir); fs.mkdirSync(dir, { mode: 0o700 });
  if (process.platform === 'win32') {
    const command = "$p=$env:MIO_PRIVATE_DIRECTORY;$s=[Security.Principal.WindowsIdentity]::GetCurrent().User;$a=New-Object Security.AccessControl.DirectorySecurity;$a.SetOwner($s);$a.SetAccessRuleProtection($true,$false);$r=New-Object Security.AccessControl.FileSystemAccessRule($s,'FullControl','ContainerInherit,ObjectInherit','None','Allow');$a.AddAccessRule($r);Set-Acl -LiteralPath $p -AclObject $a";
    execFileSync('powershell.exe', ['-NoProfile','-NonInteractive','-Command',command],
      { env: { ...cleanEnv(), MIO_PRIVATE_DIRECTORY: path.resolve(dir) }, stdio: 'ignore', windowsHide: true });
  }
}
function keyFrom(file, backupDir) {
  const absolute = outsideGit(file), root = path.resolve(backupDir);
  const compare = value => process.platform === 'win32' ? value.toLowerCase() : value;
  if (compare(absolute) === compare(root) || compare(absolute).startsWith(compare(root) + path.sep) || fs.lstatSync(absolute).isSymbolicLink()) fail('KEY_LOCATION_REJECTED');
  const key = fs.readFileSync(absolute); if (key.length !== 32) fail('KEY_INVALID'); return key;
}
function seal(data, key) {
  const iv = crypto.randomBytes(12), cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  return Buffer.concat([iv, cipher.update(data), cipher.final(), cipher.getAuthTag()]);
}
function unseal(data, key) {
  if (data.length < 28 || data.length > MAX) fail('ARCHIVE_INVALID');
  try {
    const cipher = crypto.createDecipheriv('aes-256-gcm', key, data.subarray(0,12));
    cipher.setAuthTag(data.subarray(-16));
    return Buffer.concat([cipher.update(data.subarray(12,-16)), cipher.final()]);
  } catch { fail('INTEGRITY_FAILED'); }
}
function safeAsset(root, relative) {
  if (typeof relative !== 'string' || !/^(public|private)\/[a-zA-Z0-9_./-]+\.(webp|png|jpe?g)$/.test(relative) ||
      relative.split('/').some(p => !p || p === '.' || p === '..')) fail('ASSET_PATH_REJECTED');
  const base = outsideGit(root), result = path.join(base, ...relative.split('/'));
  let current = base;
  for (const item of relative.split('/')) {
    current = path.join(current, item);
    if (fs.existsSync(current) && fs.lstatSync(current).isSymbolicLink()) fail('ASSET_PATH_REJECTED');
  }
  return result;
}
function tool(tools, name, args, input) {
  const binary = path.join(tools, name + (process.platform === 'win32' ? '.exe' : ''));
  if (!fs.existsSync(binary)) fail('TOOLS_REQUIRED');
  return new Promise((resolve, reject) => {
    const child = spawn(binary, args, { env: cleanEnv(), windowsHide: true, stdio: ['pipe','pipe','pipe'] });
    let bytes = 0, chunks = [], invalid = false;
    const timer = setTimeout(() => { invalid = true; child.kill(); }, 120000);
    child.stdout.on('data', b => { bytes += b.length; if (bytes > MAX) { invalid = true; child.kill(); } else chunks.push(b); });
    child.stderr.resume(); // No imprimir diagnósticos del proveedor ni contenido de documentos.
    child.stdin.on('error', () => {}); child.stdin.end(input);
    child.once('error', () => { clearTimeout(timer); reject(new BackupError('TOOL_FAILED')); });
    child.once('close', code => { clearTimeout(timer); code === 0 && !invalid ? resolve(Buffer.concat(chunks)) : reject(new BackupError('TOOL_FAILED')); });
  });
}
const connect = name => mongoose.createConnection('mongodb://127.0.0.1:' + PORT + '/' + name + '?directConnection=true',
  { autoCreate:false, autoIndex:false, serverSelectionTimeoutMS:1500, socketTimeoutMS:15000 }).asPromise();
const stable = value => JSON.stringify(value, (_, v) => v && typeof v === 'object' && !Array.isArray(v)
  ? Object.fromEntries(Object.entries(v).sort(([a],[b]) => a.localeCompare(b))) : v);
async function snapshot(db) {
  const all = (await db.listCollections().toArray()).filter(c => c.name !== '_m905_restore_lock').sort((a,b) => a.name.localeCompare(b.name));
  if (!all.length || all.some(c => c.type !== 'collection' || c.name.startsWith('system.'))) fail('NAMESPACE_REJECTED');
  const result = [];
  for (const c of all) {
    const hash = crypto.createHash('sha256'); let count = 0;
    for await (const document of db.collection(c.name).find({}, { raw:true, maxTimeMS:10000 }).sort({_id:1})) {
      if (!Buffer.isBuffer(document)) fail('BSON_RAW_REQUIRED');
      hash.update(document); count++;
    }
    const indexes = (await db.collection(c.name).indexes()).map(index => {
      const { key, ns, ...options } = index;
      return { keys:Object.entries(key), options };
    }).sort((a,b) => a.options.name.localeCompare(b.options.name));
    result.push({name:c.name,count,sha256:hash.digest('hex'),indexes,options:c.options});
  }
  return result;
}
async function assetInventory(db, configFile) {
  const cfg = JSON.parse(fs.readFileSync(outsideGit(configFile),'utf8'));
  if (!path.isAbsolute(cfg.root) || !Array.isArray(cfg.files)) fail('ASSET_CONFIG_INVALID');
  const expected = [];
  for (const p of await db.collection('productos').find({foto:{$type:'string',$ne:''}}, {projection:{foto:1}}).toArray())
    expected.push({kind:'product',reference:p.foto,visibility:'public'});
  for (const c of await db.collection('comprobantes').find({estado:{$in:['en_revision','aprobado','rechazado']}}, {projection:{clavePrivada:1}}).toArray())
    expected.push({kind:'receipt',reference:c.clavePrivada,visibility:'private'});
  const unique = [...new Map(expected.map(e => [e.kind + ':' + e.reference,e])).values()];
  if (unique.length !== cfg.files.length) fail('ASSET_SET_MISMATCH');
  return unique.map(item => {
    const entry = cfg.files.find(f => f.kind === item.kind && f.reference === item.reference && f.visibility === item.visibility);
    if (!entry || !entry.path.startsWith(item.visibility + '/')) fail('ASSET_MISSING');
    const file = safeAsset(cfg.root,entry.path);
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) fail('ASSET_MISSING');
    const data = fs.readFileSync(file); if (data.length > 5242880) fail('ASSET_TOO_LARGE');
    return {...item,path:entry.path,data,sha256:sha(data)};
  });
}
async function backup({source,confirm,output,assets,config}) {
  database(source,'source'); if (confirm !== source) fail('CONFIRMATION_REQUIRED');
  output = outsideGit(output);
  const key = keyFrom(config.keyFile,output);
  const connection = await connect(source), started = performance.now();
  try {
    const before = await snapshot(connection.db), objects = await assetInventory(connection.db,assets);
    privateDirectory(output);
    const archive = await tool(config.tools,'mongodump',['--host','127.0.0.1','--port',String(PORT),'--db',source,'--archive','--gzip']);
    if (!archive.length) fail('ARCHIVE_INVALID');
    const after = await snapshot(connection.db);
    const laterObjects = await assetInventory(connection.db,assets);
    if (stable(before) !== stable(after) || objects.some((f,i) => f.sha256 !== laterObjects[i]?.sha256)) fail('SOURCE_CHANGED');
    const createdAt = new Date().toISOString(), id = crypto.randomUUID(), archiveFile = '0000.enc';
    fs.writeFileSync(path.join(output,archiveFile),seal(archive,key),{flag:'wx',mode:0o600});
    const inventory = {version:1,id,createdAt,source,snapshot:before,archive:{file:archiveFile,sha256:sha(archive)},files:[]};
    for (const [i,object] of objects.entries()) {
      const {data,...entry} = object, file = String(i+1).padStart(4,'0')+'.enc';
      fs.writeFileSync(path.join(output,file),seal(data,key),{flag:'wx',mode:0o600});
      inventory.files.push({...entry,file});
    }
    const manifest = seal(Buffer.from(JSON.stringify(inventory)),key);
    fs.writeFileSync(path.join(output,'manifest.enc'),manifest,{flag:'wx',mode:0o600});
    fs.writeFileSync(path.join(output,'complete.json'),JSON.stringify({version:1,id,createdAt,manifestSha256:sha(manifest)}),{flag:'wx',mode:0o600});
    await verify({backupDir:output,config});
    log.write('info','backup','backup_completed',{durationMs:performance.now()-started,category:'success'});
    return {createdAt,durationMs:Math.round(performance.now()-started),collections:before.length,files:objects.length};
  } finally { await connection.close(); }
}
async function verify({backupDir,config}) {
  backupDir = outsideGit(backupDir);
  const key = keyFrom(config.keyFile,backupDir);
  const read = name => {
    if (!/^(complete\.json|manifest\.enc|[0-9]{4}\.enc)$/.test(name)) fail('PACKAGE_PATH_REJECTED');
    const file = path.join(backupDir,name), stat = fs.lstatSync(file);
    if (!stat.isFile() || stat.isSymbolicLink() || stat.size > MAX) fail('PACKAGE_FILE_REJECTED');
    return fs.readFileSync(file);
  };
  const envelope = JSON.parse(read('complete.json')), manifestBytes = read('manifest.enc');
  if (envelope.version !== 1 || envelope.manifestSha256 !== sha(manifestBytes)) fail('INTEGRITY_FAILED');
  const inventory = JSON.parse(unseal(manifestBytes,key));
  if (inventory.version !== 1 || envelope.id !== inventory.id || envelope.createdAt !== inventory.createdAt ||
      inventory.archive?.file !== '0000.enc' || !Array.isArray(inventory.files) || !Array.isArray(inventory.snapshot)) fail('ARCHIVE_INVALID');
  database(inventory.source,'source');
  const expected = ['complete.json','manifest.enc','0000.enc',...inventory.files.map(f=>f.file)].sort();
  if (new Set(expected).size !== expected.length || stable(fs.readdirSync(backupDir).sort()) !== stable(expected)) fail('PACKAGE_SET_MISMATCH');
  const archive = unseal(read('0000.enc'),key);
  if (sha(archive) !== inventory.archive.sha256 || archive[0] !== 31 || archive[1] !== 139) fail('INTEGRITY_FAILED');
  const objects = inventory.files.map(entry => {
    if (!['product','receipt'].includes(entry.kind) || !['private','public'].includes(entry.visibility) ||
      entry.visibility !== (entry.kind === 'receipt' ? 'private' : 'public')) fail('ASSET_CONFIG_INVALID');
    safeAsset(backupDir,entry.path);
    const data = unseal(read(entry.file),key);
    if (data.length > 5242880 || sha(data) !== entry.sha256) fail('INTEGRITY_FAILED');
    return {...entry,data};
  });
  return {inventory,archive,objects};
}
async function restore({backupDir,target,confirm,files,config}) {
  database(target,'restore'); if (target !== confirm) fail('CONFIRMATION_REQUIRED');
  files = outsideGit(files); if (fs.existsSync(files)) fail('FILES_DESTINATION_EXISTS');
  const started = performance.now(), verified = await verify({backupDir,config}); // Antes de cualquier escritura.
  const connection = await connect(target);
  try {
    if ((await connection.db.listCollections().toArray()).length) fail('TARGET_NOT_EMPTY');
    // Reserva atómica: otra restauración que compita por el mismo destino será rechazada.
    await connection.db.createCollection('_m905_restore_lock');
    privateDirectory(files);
    await tool(config.tools,'mongorestore',['--host','127.0.0.1','--port',String(PORT),'--archive','--gzip','--stopOnError',
      '--nsInclude',verified.inventory.source+'.*','--nsFrom',verified.inventory.source+'.*','--nsTo',target+'.*'],verified.archive);
    const restored = await snapshot(connection.db);
    if (stable(restored) !== stable(verified.inventory.snapshot)) fail('RESTORED_DATA_MISMATCH');
    for (const object of verified.objects) {
      const destination = safeAsset(files,object.path);
      fs.mkdirSync(path.dirname(destination),{recursive:true,mode:0o700});
      fs.writeFileSync(destination,object.data,{flag:'wx',mode:0o600});
      if (sha(fs.readFileSync(destination)) !== object.sha256) fail('RESTORED_FILE_MISMATCH');
    }
    await connection.db.collection('_m905_restore_lock').drop(); // Solo marca técnica propia de este destino nuevo.
    log.write('info','backup','restore_completed',{durationMs:performance.now()-started,category:'success'});
    return {createdAt:verified.inventory.createdAt,durationMs:Math.round(performance.now()-started),collections:restored,files:verified.objects.length};
  } finally { await connection.close(); }
}
function args(values) {
  const result = {};
  for (let i=0;i<values.length;i+=2) {
    const name = values[i]?.replace(/^--/,'');
    if (!['source','confirm','output','assets','backupDir','target','files'].includes(name) || !values[i+1] || result[name]) fail('ARGUMENTS_REJECTED');
    result[name] = values[i+1];
  }
  return result;
}
if (require.main === module) {
  (async()=>{
    const command = process.argv[2], config = localConfig(), input = args(process.argv.slice(3));
    let result;
    if (command === 'backup') result = await backup({...input,config});
    else if (command === 'restore') result = await restore({...input,config});
    else if (command === 'verify') { const v=await verify({...input,config}); result={createdAt:v.inventory.createdAt,collections:v.inventory.snapshot.length,files:v.objects.length}; }
    else fail('ARGUMENTS_REJECTED');
    console.log(JSON.stringify({status:'PASSED',...result}));
  })().catch(error=>{
    log.write('error','backup','backup_failed',{category:'unexpected'});
    console.error(JSON.stringify({status:'FAILED',code:error instanceof BackupError ? error.code : 'OPERATION_FAILED'}));
    process.exitCode=1;
  });
}
module.exports = {backup,restore,verify,snapshot,assetInventory,localConfig,database,outsideGit,safeAsset,privateDirectory,keyFrom,seal,unseal,tool,connect,cleanEnv,BackupError,PORT,sha,stable};
