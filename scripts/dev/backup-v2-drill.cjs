// Ensayo M10-C6: paquete programado formato 2, exclusivamente sintético y loopback.
// No es un restaurador operativo: no acepta paquetes, URI, claves o destinos del usuario.
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const crypto = require('node:crypto'), net = require('node:net'), assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const core = require('./backup.cjs'), scheduled = require('../backup/real.cjs');
const config = require('./config.cjs'), mongoose = require('../../backend/node_modules/mongoose');
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

async function run() {
  config.load(); // Valida worktree y perfil DEV propio, sin conectar su DB ni leer producción.
  assert(fs.statSync(path.join(config.root, '.git')).isFile());
  const tools = path.join(config.local, 'database-tools-100.20.1', 'mongodb-database-tools-windows-x86_64-100.20.1', 'bin');
  for (const tool of ['mongodump.exe', 'mongorestore.exe']) assert(fs.statSync(path.join(tools, tool)).isFile());
  const env = core.cleanEnv();
  for (const key of Object.keys(process.env)) delete process.env[key];
  Object.assign(process.env, env, { NODE_ENV: 'test', COMMERCE_ENABLED: 'false' });
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mio-m10-v2-'));
  // privateDirectory exige directorio inexistente y confina ACL; mkdtemp ya lo creó.
  fs.rmdirSync(root); core.privateDirectory(root);
  const dbpath = path.join(root, 'mongo'); core.privateDirectory(dbpath);
  const stateDir = path.join(root, 'state'); core.privateDirectory(stateDir);
  const cloudRoot = path.join(root, 'local-copy-not-cloud'); core.privateDirectory(cloudRoot);
  const source = 'mio_staging'; // Solo nombre de namespace en la réplica desechable OWNED.
  const target = 'mio_pruebas_m10_v2_restore_' + crypto.randomBytes(8).toString('hex');
  const replica = 'mioM10V2';
  const localUri = name => 'mongodb://127.0.0.1:' + core.PORT + '/' + name + '?directConnection=true';
  await new Promise((resolve, reject) => { const s = net.createServer(); s.once('error', reject);
    s.listen(core.PORT, '127.0.0.1', () => s.close(resolve)); });
  const child = spawn(config.mongoBinary, ['--bind_ip', '127.0.0.1', '--port', String(core.PORT),
    '--dbpath', dbpath, '--replSet', replica, '--logpath', path.join(root, 'mongo.log'), '--quiet'],
  { env, windowsHide: true, stdio: 'ignore' });
  let admin, connection, restored;
  const report = { status: 'FAILED', startedAt: new Date().toISOString(), format: 2,
    environment: 'OWNED_DISPOSABLE_LOOPBACK_REPLICA', sourceNamespace: source,
    sourceIsAtlas: false, productionAccess: false, storage: 'SYNTHETIC_PRIVATE_ADAPTER',
    cloud: 'LOCAL_COPY_ONLY', operationalRestoreCommand: false, checks: [] };
  async function ownership() {
    const opts = await admin.db.admin().command({ getCmdLineOpts: 1 });
    assert.equal(fs.realpathSync(opts.parsed.storage.dbPath), fs.realpathSync(dbpath));
    assert.equal(opts.parsed.net.bindIp, '127.0.0.1');
    assert.equal((await admin.db.admin().command({ hello: 1 })).setName, replica);
  }
  // Lectura funcional del framing ya emitido por scheduled.encrypt. Primero verify de todo
  // el paquete; se usa exclusivamente la clave aleatoria creada dentro de este simulacro.
  function unpack(file, key) {
    const b = fs.readFileSync(file), parts = []; let offset = 7, bytes = 0;
    assert(b.subarray(0, 7).equals(Buffer.from('MIOBK2\n')));
    for (;;) {
      const len = b.readUInt32BE(offset); offset += 4;
      assert(len >= 28 && len <= 4 * 1024 * 1024 + 28 && offset + len <= b.length);
      const plain = core.unseal(b.subarray(offset, offset + len), key); offset += len;
      if (!plain.length) break;
      bytes += plain.length; assert(bytes <= 64 * 1024 * 1024, 'Límite sintético del ensayo'); parts.push(plain);
    }
    assert.equal(offset, b.length); return Buffer.concat(parts);
  }
  try {
    for (let n = 0; n < 60; n++) {
      try { admin = await mongoose.createConnection(localUri('admin'), { serverSelectionTimeoutMS: 300 }).asPromise(); break; }
      catch { await pause(100); }
    }
    assert(admin, 'Mongo desechable no inició');
    const opts = await admin.db.admin().command({ getCmdLineOpts: 1 });
    assert.equal(fs.realpathSync(opts.parsed.storage.dbPath), fs.realpathSync(dbpath));
    await admin.db.admin().command({ replSetInitiate: { _id: replica, members: [{ _id: 0, host: '127.0.0.1:' + core.PORT }] } });
    let primary = false;
    for (let n = 0; n < 80; n++) { if ((await admin.db.admin().command({ hello: 1 })).isWritablePrimary) { primary = true; break; } await pause(100); }
    assert(primary); await ownership();
    connection = await mongoose.createConnection(localUri(source), { autoCreate: false, autoIndex: false }).asPromise();
    const models = require('../../backend/src/scripts/inicializarMongo').models(connection);
    for (const model of models) { await model.createCollection(); await model.createIndexes(); }
    const O = mongoose.Types.ObjectId, seller = new O(), buyer = new O(), product = new O(), client = new O(), live = new O(), orderId = new O();
    const model = name => models.find(m => m.modelName === name);
    const password = await require('../../backend/node_modules/bcryptjs').hash('C6 exclusivamente sintetico 2026', 10);
    await model('User').create([
      { _id: seller, nombre: 'Vendedor sintético C6', email: 'vendedor-c6@example.invalid', password, rol: 'vendedor', estado: 'activo', emailVerifiedAt: new Date() },
      { _id: buyer, nombre: 'Comprador sintético C6', email: 'comprador-c6@example.invalid', password, rol: 'cliente', estado: 'activo', emailVerifiedAt: new Date() },
    ]);
    await model('Cliente').create({ _id: client, vendedorId: seller, usuarioId: buyer, nombre: 'Cliente sintético C6' });
    await model('Producto').create({ _id: product, vendedorId: seller, codigo: 'C6-001', nombre: 'Pieza sintética C6', precio: 125, estado: 'apartado', asignacionPedidoId: orderId });
    await model('Live').create({ _id: live, vendedorId: seller, nombre: 'LIVE ficticio C6', estado: 'finalizado', cabina: { captura: false } });
    await model('Pedido').create({ _id: orderId, vendedorId: seller, clienteId: client, productoId: product, liveId: live,
      producto: 'Pieza sintética C6', cantidad: 1, precio: 125, estadoPago: 'pagado', estadoEntrega: 'entregado', planEntrega: { tipo: 'local', lugar: 'Local sintético C6' } });
    const BSON = mongoose.mongo.BSON;
    await connection.db.collection('_m10_v2_bson_probe').insertOne({ _id: new O(), date: new Date(),
      long: BSON.Long.fromString('9223372036854775806'), decimal: BSON.Decimal128.fromString('1234.5678'),
      binary: new BSON.Binary(Buffer.from([0, 1, 255])), double: new BSON.Double(2), integer: new BSON.Int32(2) });
    const image = await require('../../backend/node_modules/sharp')({ create: { width: 16, height: 16, channels: 3, background: '#369' } }).webp().toBuffer();
    const objectPath = 'fixture/receipt.webp';
    const storage = { storage: { getBucket: async () => ({ data: { public: false } }), from: () => ({
      list: async folder => ({ data: folder === '' ? [{ name: 'fixture', id: null }] : [{ name: 'receipt.webp', id: 'synthetic', metadata: { size: image.length } }] }),
      download: async p => { assert.equal(p, objectPath); return { data: new Blob([image]) }; },
    }) } };
    const c = { stateDir, cloudRoot, destination: path.join(cloudRoot, 'packages'), key: crypto.randomBytes(32),
      toolsDir: tools, bucket: 'comprobantes', cloudProvider: 'google-drive', mongoUri: localUri(source) };
    // No se invoca configuration ni se alteran sus restricciones Atlas. Se inyecta el
    // cliente del wrapper propietario, igual que las pruebas del empaquetador existente.
    const before = await core.snapshot(connection.db);
    assert.equal(await scheduled.run(c, { mongo: { connect: async () => {},
      db: name => { assert.equal(name, source); return connection.db; }, close: async () => {} }, storage }), 0);
    report.checks.push('scheduled_run_and_real_mongodump_completed');
    const packages = fs.readdirSync(c.destination).filter(n => scheduled.PACKAGE.test(n)); assert.equal(packages.length, 1);
    const independent = path.join(root, 'independent-copy');
    fs.cpSync(path.join(c.destination, packages[0]), independent, { recursive: true });
    const manifest = await scheduled.verify(independent, c.key);
    assert.equal(manifest.version, 2); assert.equal(manifest.database, source);
    assert.equal(manifest.bucket, 'comprobantes'); assert.equal(manifest.entries.length, 2);
    assert.equal(core.stable(manifest.snapshot), core.stable(before));
    report.checks.push('independent_format2_package_verified');
    restored = await mongoose.createConnection(localUri(target), { autoCreate: false, autoIndex: false }).asPromise();
    const damaged = path.join(root, 'damaged'); fs.cpSync(independent, damaged, { recursive: true });
    const damagedFile = path.join(damaged, '000000.enc'), bytes = fs.readFileSync(damagedFile); bytes[20] ^= 1; fs.writeFileSync(damagedFile, bytes);
    await assert.rejects(scheduled.verify(damaged, c.key));
    await assert.rejects(scheduled.verify(independent, crypto.randomBytes(32)));
    assert.equal((await restored.db.listCollections().toArray()).length, 0);
    report.checks.push('damaged_and_wrong_key_packages_rejected_before_target_write');
    await ownership();
    assert.match(target, /^mio_pruebas_m10_v2_restore_[a-f0-9]{16}$/);
    assert.equal((await restored.db.listCollections().toArray()).length, 0);
    const verified = await scheduled.verify(independent, c.key);
    const archiveEntry = verified.entries[0], archive = unpack(path.join(independent, archiveEntry.file), c.key);
    assert.equal(core.sha(archive), archiveEntry.sha256); assert.equal(archive.length, archiveEntry.bytes);
    async function restoreMongoIntoEmptyFixture() {
      await ownership();
      if ((await restored.db.listCollections().toArray()).length) {
        throw Object.assign(new Error('Destino sintético no vacío'), { code: 'TARGET_NOT_EMPTY' });
      }
      await core.tool(tools, 'mongorestore', ['--host', '127.0.0.1', '--port', String(core.PORT), '--archive', '--gzip', '--stopOnError',
        '--nsInclude', source + '.*', '--nsFrom', source + '.*', '--nsTo', target + '.*'], archive);
    }
    await restoreMongoIntoEmptyFixture();
    const after = await core.snapshot(restored.db); assert.equal(core.stable(after), core.stable(before));
    for (const current of models) {
      for (const doc of await restored.db.collection(current.collection.name).find().toArray()) await current.hydrate(doc).validate();
    }
    const assets = path.join(root, 'restored-private-files'); core.privateDirectory(assets);
    for (const entry of verified.entries.slice(1)) {
      assert.equal(entry.kind, 'storage'); assert.equal(entry.path, objectPath);
      const content = unpack(path.join(independent, entry.file), c.key);
      assert.equal(content.length, entry.bytes); assert.equal(core.sha(content), entry.sha256);
      const file = core.safeAsset(assets, 'private/' + entry.path); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, content, { flag: 'wx', mode: 0o600 });
      assert.deepEqual(fs.readFileSync(file), image);
    }
    const order = await restored.db.collection('pedidos').findOne();
    assert(await restored.db.collection('clientes').findOne({ _id: order.clienteId, vendedorId: order.vendedorId }));
    assert(await restored.db.collection('productos').findOne({ _id: order.productoId, vendedorId: order.vendedorId }));
    assert(await restored.db.collection('lives').findOne({ _id: order.liveId, vendedorId: order.vendedorId }));
    assert.equal(order.precio * order.cantidad, 125); assert.equal(order.estadoPago, 'pagado'); assert.equal(order.estadoEntrega, 'entregado');
    const probe = await restored.db.collection('_m10_v2_bson_probe').findOne({}, { promoteValues: false });
    assert.equal(probe.long.toString(), '9223372036854775806'); assert.equal(probe.decimal.toString(), '1234.5678');
    assert.equal(probe.integer._bsontype, 'Int32'); assert.equal(probe.double._bsontype, 'Double');
    assert.equal(probe.binary._bsontype, 'Binary'); assert(probe.date instanceof Date);
    await assert.rejects(restored.db.collection('productos').insertOne({ vendedorId: seller, codigo: 'C6-001', estado: 'activo' }), e => e.code === 11000);
    await assert.rejects(restoreMongoIntoEmptyFixture(), e => e.code === 'TARGET_NOT_EMPTY');
    report.checks.push('real_mongorestore_format2_content', 'raw_bson_hashes_and_types_equal', 'index_definitions_equal',
      'unique_index_enforced', 'business_references_and_totals_equal', 'private_image_bytes_equal', 'nonempty_target_rejected');
    report.status = 'PASSED'; report.finishedAt = new Date().toISOString();
    report.modelCollections = models.length; report.technicalProbeCollections = 1;
    report.collections = after.length; report.documents = after.reduce((n, c) => n + c.count, 0);
    report.indexes = after.reduce((n, c) => n + c.indexes.length, 0); report.restoredFiles = 1;
    report.businessTotals = { sales: 125, paid: 125, delivered: 125 };
    report.existingProductionGuardsChanged = false; report.applicationFixturesValidatedWithMongoose = true;
    return report;
  } finally {
    await connection?.close().catch(() => {}); await restored?.close().catch(() => {});
    if (admin) { try { await ownership(); await admin.db.admin().command({ shutdown: 1 }); } catch {} await admin.close().catch(() => {}); }
    if (child.exitCode === null) { await Promise.race([new Promise(resolve => child.once('exit', resolve)), pause(3000)]); if (child.exitCode === null) child.kill(); }
    fs.writeFileSync(path.join(root, 'drill-result.json'), JSON.stringify(report, null, 2));
  }
}
if (require.main === module) {
  if (process.argv.length !== 2) throw new Error('El simulacro no admite argumentos');
  run().then(r => { fs.writeFileSync(path.join(config.root, 'docs/integracion/m10-c6-restauracion-formato2.json'), JSON.stringify(r, null, 2) + '\n');
    console.log(JSON.stringify(r)); }).catch(e => { fs.writeFileSync(path.join(config.local, 'm10-c6-restore-error.json'), JSON.stringify({ code: e.code, message: e.message, stack: e.stack }));
    console.error('M10_C6_DRILL_FAILED; diagnóstico privado'); process.exitCode = 1; });
}
module.exports = { run };
