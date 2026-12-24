const { test } = require('node:test');
const assert = require('node:assert/strict');
const { run, models } = require('../src/scripts/inicializarMongo');
function environment(t) {
  const saved = { ...process.env };
  for (const k of Object.keys(process.env)) if (/^(MONGO_URI|JWT_SECRET|MIO_DEV_PROFILE|BREVO_API_KEY|SUPABASE_|SMTP_|TIKTOK_)/.test(k)) delete process.env[k];
  Object.assign(process.env, { NODE_ENV: 'test', COMMERCE_ENABLED: 'false',
    MIO_DB_INIT_DATABASE: 'mio_staging', MIO_DB_INIT_HOST: 'synthetic.mongodb.net',
    MIO_DB_INIT_URI: 'mongodb+srv://synthetic:PRIVATE_SYNTHETIC_PASSWORD@synthetic.mongodb.net/mio_staging?retryWrites=true&w=majority' });
  t.after(() => { for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k]; Object.assign(process.env, saved); });
}
function fixture(t, faults = {}) {
  environment(t);
  const state = { writes: 0, opened: 0, closed: false, records: new Map(), sessions: [], filters: [] };
  const matches = (d, f) => d.runId === f.runId && f._id.$in.includes(d._id);
  const collection = {
    findOne: async () => faults.nonempty ? { _id: 'private-existing-record' } : null,
    insertMany: async (docs, { session }) => { state.writes++; session.pending.push(...docs); },
    countDocuments: async f => [...state.records.values()].filter(d => matches(d, f)).length,
    deleteMany: async f => {
      state.filters.push(f); if (faults.cleanup) throw Error(process.env.MIO_DB_INIT_URI);
      for (const [key, d] of state.records) if (matches(d, f)) state.records.delete(key);
    },
  };
  const connection = { name: faults.database || 'mio_staging',
    db: { admin: () => ({ command: async () => faults.standalone ? {} : { setName: 'test' } }),
      listCollections: () => ({ toArray: async () => faults.list ? Promise.reject(Error('private')) : [{ name: 'usuarios', type: faults.view ? 'view' : 'collection' }] }),
      collection: () => collection, createCollection: async () => { state.writes++; } },
    model: (name, schema) => ({ modelName: name, schema, collection: { name, indexes: async () =>
      faults.indexMismatch ? [] : [{ key: { _id: 1 }, name: '_id_' }, ...schema.indexes().map(([key, opts]) => ({ key, ...opts }))] },
      createCollection: async () => { state.writes++; }, createIndexes: async () => {
        if (faults.indexBuild) throw Error(process.env.MIO_DB_INIT_URI); state.writes++;
      } }),
    startSession: async () => {
      const session = { pending: [], ended: false,
        withTransaction: async (fn, options) => {
          assert.equal(options.readConcern.level, 'snapshot'); assert.equal(options.writeConcern.w, 'majority');
          try { const value = await fn(); if (faults.commit) throw Error('secret commit');
            for (const d of session.pending) state.records.set(d._id, d); return value;
          } catch (e) { if (faults.abort) for (const d of session.pending) state.records.set(d._id, d); throw e; }
        }, endSession: async () => { session.ended = true; } };
      state.sessions.push(session); return session;
    }, close: async () => { state.closed = true; } };
  state.options = { args: ['--initialize', 'mio_staging'], open: async () => { state.opened++; return connection; } };
  return state;
}
test('guardas rechazan bases, URI y entorno antes de conectar', async t => {
  const state = fixture(t);
  const cases = [{ MIO_DB_INIT_DATABASE: 'mio_prod' }, { NODE_ENV: 'production' }, { COMMERCE_ENABLED: 'true' },
    { MONGO_URI: 'private' }, { JWT_SECRET: 'private' }, { SUPABASE_SERVICE_ROLE_KEY: 'private' },
    { MIO_DB_INIT_URI: 'mongodb://127.0.0.1/mio_staging' },
    { MIO_DB_INIT_URI: process.env.MIO_DB_INIT_URI.replace('/mio_staging', '/mio_prod') },
    { MIO_DB_INIT_HOST: 'other.mongodb.net' },
    { MIO_DB_INIT_URI: process.env.MIO_DB_INIT_URI + '&tls=false' }];
  for (const change of cases) {
    const old = { ...process.env }; Object.assign(process.env, change);
    assert.equal((await run(state.options)).error.codigo, 'CONFIG_INVALID');
    for (const k of Object.keys(change)) if (!(k in old)) delete process.env[k]; Object.assign(process.env, old);
  }
  for (const args of [[], ['--initialize', 'mio_prod_v2'], ['--initialize', 'mio_staging', '--force']])
    assert.equal((await run({ ...state.options, args })).error.codigo, 'CONFIG_INVALID');
  assert.equal(state.opened, 0);
});
test('modelos reales: índices, commit, abort y limpieza exclusiva sin datos de negocio', async t => {
  const state = fixture(t); const result = await run(state.options);
  assert.equal(result.status, 'PASSED', JSON.stringify(result)); assert.equal(result.cleanup, 'DELETED');
  assert.equal(result.collections,32); assert.equal(state.records.size, 0);
  assert.deepEqual(result.checks, ['base_sin_datos', 'colecciones_e_indices', 'transaccion_confirmada', 'transaccion_abortada', 'limpieza_tecnica']);
  assert.ok(state.sessions.every(s => s.ended)); assert.equal(state.closed, true);
  assert.equal(state.filters[0]._id.$in.length, 4); assert.ok(state.filters[0].runId);
  assert.doesNotMatch(JSON.stringify(result), /PRIVATE_SYNTHETIC|mongodb\+srv/);
  assert.equal(Object.keys(require.cache).some(p => /[\\/](expressApp|correoService|comprobanteStorage|comercioPolicy)\.js$/.test(p)), false);
});
for (const [name, faults, code] of [
  ['base con datos', { nonempty: true }, 'DATABASE_NOT_EMPTY'],
  ['base conectada distinta', { database: 'mio_prod' }, 'DATABASE_MISMATCH'],
  ['standalone', { standalone: true }, 'TRANSACTIONS_UNAVAILABLE'],
  ['vista preexistente', { view: true }, 'UNEXPECTED_NAMESPACE'],
  ['inventario de colecciones fallido', { list: true }, 'OPERATION_FAILED'],
]) test(name + ': rechazo sin escrituras', async t => {
  const state = fixture(t, faults); const result = await run(state.options);
  assert.equal(result.status, 'FAILED'); assert.equal(result.error.codigo, code);
  assert.equal(state.writes, 0); assert.equal(state.closed, true);
});
for (const faults of [{ indexBuild: true }, { indexMismatch: true }]) test('fallo de índices no inicia transacciones ni revela URI', async t => {
  const state = fixture(t, faults); const result = await run(state.options);
  assert.equal(result.status, 'FAILED'); assert.equal(state.sessions.length, 0);
  assert.doesNotMatch(JSON.stringify(result), /PRIVATE_SYNTHETIC|mongodb\+srv/);
});
test('fallo de commit intenta limpieza acotada', async t => {
  const state = fixture(t, { commit: true }); const result = await run(state.options);
  assert.equal(result.status, 'FAILED'); assert.equal(result.cleanup, 'DELETED');
  assert.equal(state.filters.length, 1); assert.ok(state.sessions.every(s => s.ended));
});
test('abort que persiste escrituras se detecta y limpia sin borrar registros ajenos', async t => {
  const state = fixture(t, { abort: true });
  const original = state.options.open;
  state.options.open = async (...args) => { const c = await original(...args); const start = c.startSession;
    c.startSession = async () => { state.records.set('foreign', { _id: 'foreign', runId: 'foreign' }); return start(); }; return c; };
  const result = await run(state.options);
  assert.equal(result.error.codigo, 'ABORT_NOT_CONFIRMED'); assert.equal(result.cleanup, 'DELETED');
  assert.deepEqual([...state.records.keys()], ['foreign']);
});
test('limpieza fallida informa referencia técnica sin secretos', async t => {
  const state = fixture(t, { cleanup: true }); const result = await run(state.options);
  assert.equal(result.status, 'FAILED'); assert.equal(result.cleanup, 'PENDING');
  assert.match(result.technicalRunId, /^[a-f0-9-]{36}$/);
  assert.doesNotMatch(JSON.stringify(result), /PRIVATE_SYNTHETIC|mongodb\+srv/);
});
test('mio_prod_v2 solo con coincidencia de argumento, variable, URI y conexión', async t => {
  const state = fixture(t, { database: 'mio_prod_v2' });
  process.env.MIO_DB_INIT_DATABASE = 'mio_prod_v2';
  process.env.MIO_DB_INIT_URI = process.env.MIO_DB_INIT_URI.replace('/mio_staging', '/mio_prod_v2');
  assert.equal((await run({ ...state.options, args: ['--initialize', 'mio_prod_v2'] })).status, 'PASSED');
});
test('MongoDB local desechable: modelos/índices reales, commit, abort y repetición vacía', {
  skip: !process.env.MIO_INIT_TEST_MONGOD,
}, async t => {
  environment(t);
  const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
  const { spawn } = require('node:child_process'), mongoose = require('mongoose');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mio-init-test-'));
  const child = spawn(process.env.MIO_INIT_TEST_MONGOD, ['--dbpath', root, '--port', '27184', '--bind_ip', '127.0.0.1',
    '--replSet', 'mioInitTest', '--logpath', path.join(root, 'mongod.log')], { windowsHide: true, stdio: 'ignore' });
  let startError, owned = false; child.on('error', e => { startError = e; });
  const closed = new Promise(resolve => child.once('close', resolve));
  t.after(async () => {
    child.kill(); await closed;
    const resolved = path.resolve(root);
    if (owned && resolved.startsWith(path.resolve(os.tmpdir()) + path.sep + 'mio-init-test-')) fs.rmSync(resolved, { recursive: true, force: true });
  });
  let c;
  for (let i = 0; i < 30; i++) {
    if (startError) throw startError;
    try { c = await mongoose.createConnection('mongodb://127.0.0.1:27184/admin?directConnection=true',
      { autoIndex:false, autoCreate:false, serverSelectionTimeoutMS:500 }).asPromise(); break; } catch {}
  }
  assert.ok(c);
  try {
    const opts = await c.db.admin().command({ getCmdLineOpts:1 });
    assert.equal(path.resolve(opts.parsed.storage.dbPath), path.resolve(root)); owned = true;
    await c.db.admin().command({ replSetInitiate:{ _id:'mioInitTest', members:[{_id:0,host:'127.0.0.1:27184'}] } });
    let primary = false;
    for(let i=0;i<100;i++) { if((await c.db.admin().command({hello:1})).isWritablePrimary){primary=true;break;} await new Promise(r=>setTimeout(r,100)); }
    assert.ok(primary);
  } finally { await c.close(); }
  // Migración aditiva sobre la réplica sintética cuya propiedad se comprobó arriba.
  const uri = 'mongodb://127.0.0.1:27184/mio_staging?replicaSet=mioInitTest';
  const options = { autoIndex:false, autoCreate:false, monitorCommands:true };
  const { prepare } = require('../src/scripts/prepararInfra');
  const open = () => mongoose.createConnection(uri, options).asPromise();
  async function inspect(apply) {
    const conn = await open();
    try { return await prepare(conn, apply); } finally { await conn.close(); }
  }
  await mongoose.connect(uri, options);
  try {
    const db = mongoose.connection.db;
    const temp = await open();
    try {
      const baseline = require('../src/scripts/inicializarMongo').models(temp)
        .filter(m => !m.collection.name.startsWith('infra_'));
      assert.equal(baseline.length, 22);
      for (const m of baseline) { await m.createCollection(); await m.createIndexes(); }
    } finally { await temp.close(); }
    const synthetic = { _id:'release-check', nombre:'fixture' };
    await db.collection('productos').insertOne(synthetic);
    assert.equal((await inspect(false)).pending.length, 10);
    assert.equal((await db.listCollections().toArray()).length, 22);
    assert.equal((await inspect(true)).prepared.length, 10);
    assert.deepEqual((await inspect(true)).prepared, []);
    assert.equal((await inspect(false)).status, 'READY');
    assert.deepEqual(await db.collection('productos').findOne({_id:synthetic._id}), synthetic);
    await db.collection('productos').deleteOne({_id:synthetic._id});
    const { mongoCollector } = require('../src/infra/mongoCollector');
    const { httpCollector } = require('../src/infra/httpCollector');
    const { flushCurrentSnapshot } = require('../src/infra/telemetryPersistenceService');
    mongoCollector.observe(mongoose.connection);
    await db.command({ping:1});
    assert.ok((await mongoCollector.snapshot()).observedByMio.totalOps > 0);
    httpCollector.recordScope(httpCollector.commercial, {
      route:'/fixture', method:'GET', status:503, durationMs:42, bytesIn:1, bytesOut:80,
    });
    const saved = process.env.INFRA_PERSISTENCE_ENABLED;
    try {
      process.env.INFRA_PERSISTENCE_ENABLED = 'false';
      assert.equal((await flushCurrentSnapshot()).persisted, false);
      const buckets = db.collection('infra_telemetry_buckets');
      assert.equal(await buckets.countDocuments(), 0);
      process.env.INFRA_PERSISTENCE_ENABLED = 'true';
      for (let j=0;j<2;j++) assert.equal((await flushCurrentSnapshot()).persisted, true);
      const minutes = await buckets.find({granularity:'minute'}).toArray();
      const sum = key => minutes.reduce((acc,m) => acc + m[key],0);
      assert.equal(sum('sampleCount'),2);
      assert.equal(sum('httpRequests'),1);
      assert.equal(sum('httpErrors'),1);
      assert.equal(sum('transferBytesOut'),80);
      await buckets.deleteMany({});
      await db.collection('infra_retention_configs').deleteMany({});
    } finally {
      if(saved===undefined) delete process.env.INFRA_PERSISTENCE_ENABLED;
      else process.env.INFRA_PERSISTENCE_ENABLED=saved;
    }
  } finally { await mongoose.disconnect(); }
  for(let i=0;i<2;i++) {
    const result = await run({ args:['--initialize','mio_staging'], open: () => mongoose.createConnection(
      'mongodb://127.0.0.1:27184/mio_staging?replicaSet=mioInitTest',
      { autoIndex:false, autoCreate:false, serverSelectionTimeoutMS:3000 }).asPromise() });
    assert.equal(result.status,'PASSED',JSON.stringify(result)); assert.equal(result.cleanup,'DELETED'); assert.equal(result.collections,32);
  }
  c = await mongoose.createConnection('mongodb://127.0.0.1:27184/mio_staging?replicaSet=mioInitTest',
    { autoIndex:false,autoCreate:false }).asPromise();
  try {
    // El arranque beta reutiliza la acreditación de índices sin crearlos ni migrar datos.
    await require('../src/config/renderBetaConfig').verifyDatabase(c,{database:'mio_staging'});
    await c.db.collection('usuarios').createIndex({email:1},{name:'email_1',unique:true});
    await assert.rejects(require('../src/config/renderBetaConfig').verifyDatabase(c,{database:'mio_staging'}),
      {code:'LEGACY_EMAIL_INDEX',collection:'usuarios',index:'email_1'});
    assert.ok((await c.db.collection('usuarios').indexes()).some(i=>i.name==='email_1'));
    await c.db.collection('usuarios').dropIndex('email_1'); // Solo la réplica sintética de este test.
    await c.db.collection('deseos').dropIndex('compradorId_1_productoId_1');
    await assert.rejects(require('../src/config/renderBetaConfig').verifyDatabase(c,{database:'mio_staging'}));
  } finally { await c.close(); }
});
