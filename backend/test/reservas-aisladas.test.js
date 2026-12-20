const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const mongoose = require('mongoose');

test('Replica set desechable: reservas, vencimientos, comprobantes y consistencia', {
  skip: !process.env.MIO_RESERVAS_MONGOD,
}, async t => {
  const tmp = path.resolve(__dirname, '../../tmp');
  fs.mkdirSync(tmp, { recursive: true });
  const dbpath = fs.mkdtempSync(path.join(tmp, 'reservas-mongo-'));
  const uri = 'mongodb://127.0.0.1:27182/mio_pruebas_reservas?directConnection=true';
  const mongo = spawn(process.env.MIO_RESERVAS_MONGOD, ['--dbpath', dbpath,
    '--port', '27182', '--bind_ip', '127.0.0.1', '--replSet', 'mioPruebas',
    '--logpath', path.join(dbpath, 'mongod.log')], { windowsHide: true, stdio: 'ignore' });
  let inicioError, propio = false;
  mongo.on('error', error => { inicioError = error; });
  const cerrado = new Promise(resolve => mongo.once('close', resolve));
  t.after(async () => {
    await mongoose.disconnect();
    mongo.kill(); await cerrado;
    const destino = path.resolve(dbpath);
    assert.ok(destino.startsWith(tmp + path.sep + 'reservas-mongo-'));
    if (propio) fs.rmSync(destino, { recursive: true, force: true });
  });
  for (let i = 0; i < 20; i++) {
    if (inicioError) throw inicioError;
    try { await mongoose.connect(uri, { autoIndex: false, serverSelectionTimeoutMS: 500 }); break; }
    catch { /* Solo conectar a la instancia local exclusiva. */ }
  }
  assert.equal(mongoose.connection.readyState, 1);
  const opts = await mongoose.connection.db.admin().command({ getCmdLineOpts: 1 });
  assert.equal(path.resolve(opts.parsed.storage.dbPath), dbpath);
  propio = true;
  await mongoose.connection.db.admin().command({ replSetInitiate: {
    _id: 'mioPruebas', members: [{ _id: 0, host: '127.0.0.1:27182' }],
  } });
  let primario = false;
  for (let i = 0; i < 100; i++) {
    if ((await mongoose.connection.db.admin().command({ hello: 1 })).isWritablePrimary) { primario = true; break; }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.ok(primario);
  await mongoose.disconnect();
  const entorno = { ...process.env, MIO_MONGO_PRUEBAS_URI: 'mongodb://127.0.0.1:27182/mio_pruebas_reservas?replicaSet=mioPruebas' };
  // El proceso hijo tiene su propio runner; no heredar el contexto del runner padre.
  delete entorno.NODE_TEST_CONTEXT;
  const files = process.env.MIO_RESERVAS_SUITE === 'tiendas-publicas' ? ['test/vitrina-mongo.test.js'] : process.env.MIO_RESERVAS_SUITE === 'live-reservations' ? ['test/live-reservations-mongo.test.js','test/live-stabilization-mongo.test.js','test/cabina-mongo.test.js','test/deferred-link-mongo.test.js'] : process.env.MIO_RESERVAS_SUITE === 'vitrina-deseos' ? ['test/vitrina-deseos-mongo.test.js','test/inventario-mongo.test.js'] : process.env.MIO_RESERVAS_SUITE === 'busqueda' ? ['test/producto-busqueda.test.js'] : process.env.MIO_RESERVAS_SUITE === 'comercio-solo' ? ['test/comercio-mongo.test.js'] : process.env.MIO_RESERVAS_SUITE === 'comercio' ? [
    'test/comercio-mongo.test.js', 'test/reservas-mongo.test.js',
    'test/expiracion-reservas-mongo.test.js', 'test/comprobantes-mongo.test.js',
    'test/inventario-mongo.test.js', 'test/carrito-mongo.test.js',
  ] : process.env.MIO_RESERVAS_SUITE === 'cabina' ? ['test/cabina-mongo.test.js','test/deferred-link-mongo.test.js'] : process.env.MIO_73_DEMO_ONLY === 'true' ? ['test/carrito-mongo.test.js'] : [
    'test/live-reservations-mongo.test.js',
    'test/live-stabilization-mongo.test.js',
    'test/comercio-mongo.test.js',
    'test/producto-busqueda.test.js',
    'test/vitrina-deseos-mongo.test.js',
    'test/reservas-mongo.test.js', 'test/expiracion-reservas-mongo.test.js',
    'test/comprobantes-mongo.test.js', 'test/consistencia-mongo.test.js', 'test/inventario-mongo.test.js', 'test/carrito-mongo.test.js', 'test/cabina-mongo.test.js', 'test/vitrina-mongo.test.js','test/deferred-link-mongo.test.js'];
  const hijo = spawn(process.execPath, ['--test', '--test-concurrency=1', ...files], {
    cwd: path.resolve(__dirname, '..'), windowsHide: true,
    env: entorno,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  t.after(() => { if (hijo.exitCode === null) hijo.kill(); });
  let salida = '';
  hijo.stdout.on('data', datos => { salida += datos; });
  hijo.stderr.on('data', datos => { salida += datos; });
  const codigo = await new Promise((resolve, reject) => { hijo.on('error', reject); hijo.on('close', resolve); });
  assert.equal(codigo, 0, salida);
  assert.match(salida, /pass [1-9]\d*/);
  assert.match(salida, /skipped 0/);
  assert.doesNotMatch(salida, /skipping running files/);
  t.diagnostic(salida);
});
