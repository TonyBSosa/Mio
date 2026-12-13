// Respaldos reales: solo lecturas de mio_staging y Storage privado. Sin restauración.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { spawn, execFileSync } = require('node:child_process');
const { Readable } = require('node:stream');
const { once } = require('node:events');
const legacy = require('../dev/backup.cjs');
const MAGIC = Buffer.from('MIOBK2\n'), CHUNK = 4 * 1024 * 1024;
const PACKAGE = /^mio-staging-\d{4}-\d{2}-\d{2}-[a-f0-9-]{36}$/;
const fail = code => { throw Object.assign(new Error('Respaldo no completado'), { code }); };
const within = (parent, child) => { const rel = path.relative(path.resolve(parent), path.resolve(child)); return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel)); };
function configuration(file) {
  const c = JSON.parse(fs.readFileSync(legacy.outsideGit(file), 'utf8'));
  const mongo = new URL(c.mongoUri), storage = new URL(c.supabaseUrl);
  if (mongo.protocol !== 'mongodb+srv:' || mongo.pathname !== '/mio_staging' || mongo.hostname !== c.mongoHost ||
      !/^[a-z0-9.-]+\.mongodb\.net$/.test(mongo.hostname) || !mongo.username || !mongo.password || mongo.port || mongo.hash ||
      [...mongo.searchParams.keys()].some(k => !['retryWrites','w','appName','authSource'].includes(k)) ||
      (mongo.searchParams.has('w') && mongo.searchParams.get('w') !== 'majority') ||
      storage.origin !== 'https://' + c.supabaseProjectRef + '.supabase.co' || storage.pathname !== '/' || storage.search || storage.hash || storage.username || storage.password ||
      !/^[a-z0-9]{20}$/.test(c.supabaseProjectRef) || c.bucket !== 'comprobantes' || !c.supabaseKey) fail('TARGET_REJECTED');
  for (const name of ['cloudRoot','destination','stateDir','keyFile','toolsDir']) {
    if (!path.isAbsolute(c[name] || '')) fail('PATH_REJECTED');
    c[name] = legacy.outsideGit(c[name]);
  }
  if (c.cloudProvider !== 'google-drive') fail('CLOUD_PROVIDER_REJECTED');
  if (!fs.existsSync(c.cloudRoot) || !within(c.cloudRoot, c.destination) || c.cloudRoot === c.destination ||
      within(c.cloudRoot, c.keyFile) || within(c.cloudRoot, c.stateDir) || within(c.cloudRoot, file) ||
      within(c.destination, c.toolsDir)) fail('SEPARATION_REQUIRED');
  if (!fs.statSync(path.join(c.toolsDir, 'mongodump' + (process.platform === 'win32' ? '.exe' : ''))).isFile()) fail('TOOLS_REQUIRED');
  c.key = legacy.keyFrom(c.keyFile, c.cloudRoot);
  return c;
}
async function write(output, data) { if (!output.write(data)) await once(output, 'drain'); }
async function encrypt(source, file, key) {
  const output = fs.createWriteStream(file, { flags: 'wx', mode: 0o600 });
  // Capture write errors even while waiting for the source.
  let writeError; output.on('error', e => { writeError = e; });
  const hash = crypto.createHash('sha256'); let bytes = 0;
  const frame = async b => { const encrypted = legacy.seal(b, key), len = Buffer.alloc(4); len.writeUInt32BE(encrypted.length); await write(output, len); await write(output, encrypted); };
  try {
    await write(output, MAGIC);
    for await (const value of source) {
      if (writeError) throw writeError;
      const data = Buffer.from(value);
      hash.update(data); bytes += data.length;
      for (let offset = 0; offset < data.length; offset += CHUNK) await frame(data.subarray(offset, offset + CHUNK));
    }
    await frame(Buffer.alloc(0));
    const finished = once(output, 'finish'); output.end(); await finished;
    return { bytes, sha256: hash.digest('hex') };
  } catch (error) { output.destroy(); throw error; }
}
async function verifyFile(file, key, expected) {
  const handle = await fs.promises.open(file, 'r');
  const hash = crypto.createHash('sha256'); let bytes = 0, offset = 0;
  async function read(n) { const b = Buffer.alloc(n); let done = 0; while (done < n) { const r = await handle.read(b, done, n - done, offset); if (!r.bytesRead) fail('INTEGRITY_FAILED'); done += r.bytesRead; offset += r.bytesRead; } return b; }
  try {
    if (!(await read(MAGIC.length)).equals(MAGIC)) fail('FORMAT_REJECTED');
    for (;;) {
      const len = (await read(4)).readUInt32BE(); if (len < 28 || len > CHUNK + 28) fail('INTEGRITY_FAILED');
      const plain = legacy.unseal(await read(len), key);
      if (!plain.length) break;
      hash.update(plain); bytes += plain.length;
    }
    if ((await handle.stat()).size !== offset || bytes !== expected.bytes || hash.digest('hex') !== expected.sha256) fail('INTEGRITY_FAILED');
  } finally { await handle.close(); }
}
function inventory(dir, key) {
  const data = JSON.parse(legacy.unseal(fs.readFileSync(path.join(dir, 'manifest.enc')), key));
  if (data.version !== 2 || data.database !== 'mio_staging' || !Array.isArray(data.entries) || !data.entries.length ||
      data.entries[0].kind !== 'mongo' || new Set(data.entries.map(e => e.file)).size !== data.entries.length ||
      data.entries.some(e => !/^\d{6}\.enc$/.test(e.file) || !Number.isSafeInteger(e.bytes) || e.bytes < 0 || !/^[a-f0-9]{64}$/.test(e.sha256))) fail('MANIFEST_REJECTED');
  return data;
}
async function verify(dir, key) {
  const data = inventory(dir, key);
  const allowed = new Set(['manifest.enc', ...data.entries.map(e => e.file)]);
  for (const name of fs.readdirSync(dir)) if (!allowed.has(name) || !fs.lstatSync(path.join(dir, name)).isFile() || fs.lstatSync(path.join(dir, name)).isSymbolicLink()) fail('PACKAGE_REJECTED');
  for (const entry of data.entries) await verifyFile(path.join(dir, entry.file), key, entry);
  return data;
}
async function storageInventory(client, bucket) {
  const { data, error } = await client.storage.getBucket(bucket);
  if (error || !data || data.public !== false) fail('PRIVATE_BUCKET_REQUIRED');
  const result = [], folders = [''], seen = new Set();
  while (folders.length) {
    const folder = folders.pop(); if (seen.has(folder) || seen.size > 100000) fail('STORAGE_LIST_FAILED'); seen.add(folder);
    for (let offset = 0;; offset += 100) {
      const response = await client.storage.from(bucket).list(folder, { limit: 100, offset, sortBy: { column: 'name', order: 'asc' } });
      if (response.error || !Array.isArray(response.data)) fail('STORAGE_LIST_FAILED');
      for (const item of response.data) {
        if (typeof item.name !== 'string' || !item.name || item.name.includes('/') || item.name.includes('\\') || ['.','..'].includes(item.name)) fail('STORAGE_PATH_REJECTED');
        const object = folder ? folder + '/' + item.name : item.name;
        if (!item.id) folders.push(object);
        else result.push({ path: object, id: item.id, updatedAt: item.updated_at, metadata: item.metadata });
      }
      if (response.data.length < 100) break;
    }
  }
  return result.sort((a, b) => a.path.localeCompare(b.path));
}
async function dump(c, dir, scratch) {
  const secret = path.join(scratch, 'mongodump.yml');
  fs.writeFileSync(secret, 'uri: ' + JSON.stringify(c.mongoUri) + '\n', { flag: 'wx', mode: 0o600 });
  const child = spawn(path.join(c.toolsDir, 'mongodump' + (process.platform === 'win32' ? '.exe' : '')),
    ['--config', secret, '--db', 'mio_staging', '--archive', '--gzip'], { env: legacy.cleanEnv(), windowsHide: true, stdio: ['ignore','pipe','pipe'] });
  child.stderr.resume();
  const done = new Promise((resolve, reject) => { child.once('error', () => reject(Object.assign(new Error(), { code: 'DUMP_FAILED' }))); child.once('close', code => code === 0 ? resolve() : reject(Object.assign(new Error(), { code: 'DUMP_FAILED' }))); });
  done.catch(() => {});
  const timer = setTimeout(() => child.kill(), 30 * 60000);
  try { const entry = await encrypt(child.stdout, path.join(dir, '000000.enc'), c.key); await done; if (!entry.bytes) fail('DUMP_EMPTY'); return { kind: 'mongo', file: '000000.enc', ...entry }; }
  finally { clearTimeout(timer); child.kill(); fs.unlinkSync(secret); }
}
function day(date = new Date()) { const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Tegucigalpa', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date).map(p => [p.type, p.value])); return `${parts.year}-${parts.month}-${parts.day}`; }
function log(c, status, details = {}) {
  const row = JSON.stringify({ timestamp: new Date().toISOString(), status, database: 'mio_staging', ...details });
  fs.appendFileSync(path.join(c.stateDir, 'runs.jsonl'), row + '\n', { mode: 0o600 }); console.log(row);
}
function removePackage(root, name) {
  if (!PACKAGE.test(name)) fail('RETENTION_PATH_REJECTED');
  const resolvedRoot = fs.realpathSync(root), dir = path.join(resolvedRoot, name);
  if (!within(resolvedRoot, fs.realpathSync(dir)) || fs.lstatSync(dir).isSymbolicLink()) fail('RETENTION_PATH_REJECTED');
  const names = fs.readdirSync(dir);
  for (const file of names) if (!/^(manifest|\d{6})\.enc$/.test(file) || !fs.lstatSync(path.join(dir, file)).isFile() || fs.lstatSync(path.join(dir, file)).isSymbolicLink()) fail('RETENTION_PATH_REJECTED');
  for (const file of names) fs.unlinkSync(path.join(dir, file)); fs.rmdirSync(dir);
}
async function retain(c, checkSync = () => true) {
  const names = fs.readdirSync(c.destination).filter(n => PACKAGE.test(n));
  const records = [];
  for (const name of names) { const dir = path.join(c.destination, name); const data = await verify(dir, c.key); if (!checkSync(dir)) fail('SYNC_PENDING'); records.push({ name, day: data.day, createdAt: data.createdAt }); }
  records.sort((a,b) => b.createdAt.localeCompare(a.createdAt));
  const kept = new Set(); let removed = 0;
  for (const item of records) { if (!kept.has(item.day) && kept.size < 7) { kept.add(item.day); continue; } removePackage(c.destination, item.name); removed++; }
  return removed;
}
function cleanScratch(c, dir) {
  if (!dir || !fs.existsSync(dir)) return;
  if (path.dirname(path.resolve(dir)) !== path.resolve(c.stateDir) || !/^run-[a-f0-9-]{36}$/.test(path.basename(dir)) || fs.lstatSync(dir).isSymbolicLink()) fail('SCRATCH_PATH_REJECTED');
  const pkg=path.join(dir,'package');
  if(fs.existsSync(pkg)){
    if(!fs.lstatSync(pkg).isDirectory() || fs.lstatSync(pkg).isSymbolicLink()) fail('SCRATCH_PATH_REJECTED');
    const files=fs.readdirSync(pkg);
    for(const name of files) if(!/^(manifest|\d{6})\.enc$/.test(name) || !fs.lstatSync(path.join(pkg,name)).isFile() || fs.lstatSync(path.join(pkg,name)).isSymbolicLink()) fail('SCRATCH_PATH_REJECTED');
    for(const name of files) fs.unlinkSync(path.join(pkg,name)); fs.rmdirSync(pkg);
  }
  if(fs.readdirSync(dir).length===0)fs.rmdirSync(dir);
}
function lock(c) {
  const file = path.join(c.stateDir, 'run.lock');
  if (fs.existsSync(file)) {
    let prior; try { prior = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { fail('LOCKED'); }
    try { process.kill(prior.pid, 0); fail('LOCKED'); } catch (e) { if (e.code !== 'ESRCH') throw e; }
    fs.unlinkSync(file);
  }
  fs.writeFileSync(file, JSON.stringify({ pid: process.pid }), { flag: 'wx', mode: 0o600 });
  return () => fs.unlinkSync(file);
}
async function run(c, dependencies = {}) {
  const unlock = lock(c), started = Date.now(); let connection, scratch, pending;
  try {
    const { MongoClient } = require('../../backend/node_modules/mongodb');
    const { createClient } = require('../../backend/node_modules/@supabase/supabase-js');
    connection = dependencies.mongo || new MongoClient(c.mongoUri, { serverSelectionTimeoutMS: 10000, connectTimeoutMS: 10000, socketTimeoutMS: 30000, maxPoolSize: 2 });
    await connection.connect(); const db = connection.db('mio_staging');
    const storage = dependencies.storage || createClient(c.supabaseUrl, c.supabaseKey, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (url, options) => fetch(url, { ...options, signal: AbortSignal.timeout(30000) }) } });
    const before = await legacy.snapshot(db), objects = await storageInventory(storage, c.bucket);
    const id = crypto.randomUUID(), date = day();
    scratch = path.join(c.stateDir, 'run-' + id); fs.mkdirSync(scratch, { mode: 0o700 });
    fs.mkdirSync(c.destination, { recursive: true });
    pending = path.join(scratch, 'package'); fs.mkdirSync(pending, { mode: 0o700 });
    const entries = [await (dependencies.dump || dump)(c, pending, scratch)];
    for (const [index, object] of objects.entries()) {
      const response = await storage.storage.from(c.bucket).download(object.path);
      if (response.error || !response.data) fail('STORAGE_DOWNLOAD_FAILED');
      const file = String(index + 1).padStart(6, '0') + '.enc';
      entries.push({ kind: 'storage', path: object.path, metadata: object.metadata, file, ...await encrypt(Readable.fromWeb(response.data.stream()), path.join(pending, file), c.key) });
    }
    if (legacy.stable(before) !== legacy.stable(await legacy.snapshot(db)) || legacy.stable(objects) !== legacy.stable(await storageInventory(storage, c.bucket))) fail('SOURCE_CHANGED');
    const manifest = { version: 2, database: 'mio_staging', bucket: c.bucket, day: date, createdAt: new Date().toISOString(), snapshot: before, entries };
    fs.writeFileSync(path.join(pending, 'manifest.enc'), legacy.seal(Buffer.from(JSON.stringify(manifest)), c.key), { flag: 'wx', mode: 0o600 });
    await verify(pending, c.key);
    // Only ciphertext and its encrypted manifest leave the private local workspace.
    const copied = path.join(c.destination, '.pending-' + id); fs.mkdirSync(copied, { mode: 0o700 });
    for (const file of fs.readdirSync(pending)) fs.copyFileSync(path.join(pending, file), path.join(copied, file), fs.constants.COPYFILE_EXCL);
    await verify(copied, c.key);
    const target = path.join(c.destination, 'mio-staging-' + date + '-' + id); fs.renameSync(copied, target);
    for (const file of fs.readdirSync(pending)) fs.unlinkSync(path.join(pending, file)); fs.rmdirSync(pending); pending = undefined;
    if (c.cloudProvider === 'google-drive') {
      // Drive Desktop owns remote upload. Do not label a cached virtual-drive read as remote verification.
      const removed = await retain(c, () => true);
      log(c, 'LOCAL_VERIFIED', { package: path.basename(target), objects: objects.length, collections: before.length, integrity: 'VERIFIED', sync: 'DESKTOP_CLIENT_PENDING', removed, durationMs: Date.now()-started }); return 0;
    }
    fail('CLOUD_PROVIDER_REJECTED');
  } catch (error) {
    const code = error.name === 'MongoServerSelectionError' ? 'MONGO_UNAVAILABLE' : error.code === 18 ? 'MONGO_AUTHENTICATION_FAILED' : /^[A-Z][A-Z0-9_]{1,79}$/.test(String(error.code)) ? error.code : 'BACKUP_FAILED';
    log(c, 'FAILED', { code, durationMs: Date.now()-started }); return 1;
  } finally {
    try { await connection?.close(); cleanScratch(c, scratch); } finally { unlock(); }
  }
}
async function probe(c) {
  const id=crypto.randomUUID(),local=path.join(c.stateDir,'probe-'+id),target=path.join(c.destination,'.probe-'+id);
  fs.mkdirSync(local,{mode:0o700});fs.mkdirSync(c.destination,{recursive:true});fs.mkdirSync(target);
  try {
    const entry=await encrypt(Readable.from([crypto.randomBytes(128)]),path.join(local,'probe.enc'),c.key);
    fs.copyFileSync(path.join(local,'probe.enc'),path.join(target,'probe.enc'),fs.constants.COPYFILE_EXCL);
    await verifyFile(path.join(target,'probe.enc'),c.key,entry);
    fs.unlinkSync(path.join(local,'probe.enc'));fs.rmdirSync(local);
    log(c,'DESTINATION_PROBE_VERIFIED',{package:path.basename(target),integrity:'VERIFIED',sync:'DESKTOP_CLIENT_PENDING'});
    return 0;
  } catch {log(c,'FAILED',{code:'DESTINATION_PROBE_FAILED'});return 1;}
}
if (require.main === module) {
  (async () => {
    if (process.argv.length !== 4 || !['run','verify','probe'].includes(process.argv[2])) fail('ARGUMENTS_REJECTED');
    const c = configuration(process.argv[3]);
    if (process.argv[2] === 'run') process.exitCode = await run(c);
    else if (process.argv[2] === 'probe') process.exitCode = await probe(c);
    else { const names = fs.readdirSync(c.destination).filter(n => PACKAGE.test(n)); for (const name of names) await verify(path.join(c.destination, name), c.key); console.log(JSON.stringify({ status: 'VERIFIED', packages: names.length })); }
  })().catch(() => { console.error(JSON.stringify({ status: 'FAILED', code: 'CONFIG_OR_LOCK_FAILED' })); process.exitCode = 1; });
}
module.exports = { probe, configuration, encrypt, verifyFile, verify, inventory, storageInventory, dump, day, retain, removePackage, run, within, PACKAGE };
