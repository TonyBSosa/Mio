const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { structure, buildExport, argumentsFor, run } = require('../src/scripts/exportarModeloDatos');
const root = path.resolve(__dirname, '../..');
const mongoose = require('mongoose');
function model(modelName, name, definition) {
  const schema = new mongoose.Schema(definition);
  return { modelName, collection: { name }, schema };
}
const ref = target => ({ type: mongoose.Schema.Types.ObjectId, ref: target });
const producto = model('Producto', 'productos', { vendedorId: ref('User'), codigo: String, pedidoId: ref('Pedido') });
producto.schema.index({ vendedorId: 1, codigo: 1 }, { unique: true, partialFilterExpression: { codigo: { $type: 'string' } } });
const confirmacion = model('ConfirmacionCompra', 'confirmaciones_compra', { lineas: [{ reservaId: ref('SolicitudApartado') }] });
const auditoria = model('AuditoriaComercial', 'auditorias_comerciales', { reservaIds: [ref('SolicitudApartado')] });
const usuario = model('User', 'usuarios', { privateSecret: String });
const entry = model => ({ model, archivo: 'backend/src/models/productos.js', sha256: 'test-schema-hash' });
const names = new Map([[producto.modelName, 'productos'], [confirmacion.modelName, 'confirmaciones_compra'],
  [auditoria.modelName, 'auditorias_comerciales'], ['SolicitudApartado', 'solicitudes_apartado'], ['Pedido', 'pedidos'], ['User', 'usuarios']]);
test('export: referencias anidadas y arrays son logicas, no claves foraneas del motor', () => {
  const a = structure(auditoria, names);
  assert.ok(a.relaciones.some(r => r.columna === 'reservaIds' && r.tabla_referencia === 'solicitudes_apartado'));
  const c = structure(confirmacion, names);
  assert.ok(c.relaciones.some(r => r.columna === 'lineas.reservaId'));
  assert.ok(c.relaciones.every(r => r.impuesta_por_motor === false));
});
function database({ unknown = false, fail = false, noPk = false } = {}) {
  let reads = 0;
  const db = {
    listCollections: () => ({ toArray: async () => ['productos', 'usuarios', '_dev_metadata', ...(unknown ? ['sin_modelo'] : [])].map(name => ({ name, type: 'collection' })) }),
    collection: nombre => {
      assert.equal(nombre, 'productos'); // autenticacion nunca consultada
      return {
        countDocuments: async filter => { reads++; assert.deepEqual(filter, {}); if (fail) throw Error('PRIVATE_URI_CREDENTIAL'); return 6; },
        indexes: async () => noPk ? [] : [{ name: '_id_', key: { _id: 1 } }, { name: 'vendedorId_1_codigo_1', key: { vendedorId: 1, codigo: 1 }, unique: true, partialFilterExpression: { codigo: { $type: 'string' } } }],
        aggregate: () => ({ toArray: async () => [] }),
      };
    },
  };
  return { db, reads: () => reads };
}
// Modelos auxiliares para resolver referencias, sin crear sus colecciones.
const models = [producto, usuario, model('Pedido', 'pedidos', {}), model('SolicitudApartado', 'solicitudes_apartado', {})].map(entry);
test('export: solo conteos e indices existentes, sin registros ni colecciones artificiales', async () => {
  const fixture = database();
  const data = await buildExport({ db: fixture.db, models, root, now: () => new Date('2026-12-05T12:00:00Z') });
  assert.equal(data.generado_at, '2026-12-05T12:00:00.000Z');
  assert.equal(data.resumen.tablas, 1);
  assert.equal(data.resumen.tabla_con_mas_filas, 'productos');
  assert.equal(data.resumen.filas_maximas, 6);
  assert.equal(data.resumen.claves_foraneas_impuestas_por_motor, 0);
  assert.equal(data.tablas[0].control_acceso, 'servidor');
  assert.equal(data.tablas[0].indices[1].unico, true);
  assert.equal(data.tablas[0].indices[1].parcial, true);
  assert.deepEqual(data.tablas[0].indices[1].filtro_parcial, { codigo: { $type: 'string' } });
  assert.equal(JSON.stringify(data).includes('privateSecret'), false);
  assert.deepEqual(data.exclusiones.autenticacion, ['usuarios']);
  assert.ok(data.exclusiones.modelos_sin_coleccion.includes('pedidos'));
  assert.equal(fixture.reads(), 1);
  assert.equal(JSON.stringify(data).includes('PRIVATE_URI_CREDENTIAL'), false);
});
test('export: rechaza colecciones sin esquema, errores de lectura y ausencia de indice primario', async () => {
  for (const options of [{ unknown: true }, { fail: true }, { noPk: true }]) {
    await assert.rejects(buildExport({ db: database(options).db, models, root }));
  }
});
test('export: argumentos inválidos fallan antes de conectar y no revelan credenciales heredadas', async () => {
  const result = await run({ args: ['--uri', 'mongodb+srv://private:secret@external.invalid/private'] });
  assert.equal(result.status, 'FAILED');
  assert.equal(JSON.stringify(result).includes('private'), false);
  assert.equal(JSON.stringify(result).includes('secret'), false);
});

test('export: declara acceso en la raiz solo con evidencia para al menos dos colecciones', async () => {
  const one = database();
  const single = await buildExport({ db: one.db, models, root });
  assert.equal(single.control_acceso, undefined);
  const db = database().db;
  const originalList = db.listCollections;
  const originalCollection = db.collection;
  db.listCollections = () => ({ toArray: async () => [...await originalList().toArray(), { name: 'pedidos', type: 'collection' }] });
  db.collection = nombre => nombre === 'pedidos' ? {
    countDocuments: async () => 0,
    indexes: async () => [{ name: '_id_', key: { _id: 1 } }],
    aggregate: () => ({ toArray: async () => [] }),
  } : originalCollection(nombre);
  const data = await buildExport({ db, models, root });
  assert.equal(data.control_acceso, 'servidor');
  assert.equal(data.verificacion_path, 'backend/src/repositories/pedidoRepository.js');
  assert.equal(data.tablas.filter(t => t.control_acceso === 'servidor').length, 2);
});

test('export: embebidos conservan su estructura y no aumentan el número de colecciones', async () => {
  const pedido = model('Pedido', 'pedidos', {
    planEntrega: new mongoose.Schema({ lugar: String, fecha: String }, { _id: false }),
    opciones: { mostrar: Boolean }, lineas: [{ reservaId: ref('SolicitudApartado') }],
  });
  const info = structure(pedido, names);
  assert.ok(info.embebidos.some(e => e.ruta === 'planEntrega' && !e.identificador_propio));
  assert.ok(info.embebidos.some(e => e.ruta === 'lineas' && e.forma === 'lista'));
  assert.ok(info.embebidos.every(e => e.coleccion_independiente === false));
  const data = await buildExport({ db: database().db, models: [...models, entry(pedido)], root });
  assert.equal(data.resumen.tablas, 1);
  assert.equal(data.esquemas.find(s => s.coleccion === 'pedidos').existente_en_base, false);
});

test('export: describe relaciones usadas por el servidor sin agregar ref al modelo', () => {
  const aviso = model('NotificacionReserva', 'notificaciones_reserva', {
    reservaId: mongoose.Schema.Types.ObjectId, compradorId: mongoose.Schema.Types.ObjectId,
    vendedorId: mongoose.Schema.Types.ObjectId,
  });
  const data = structure(aviso, names);
  assert.equal(data.relaciones.length, 3);
  assert.equal(aviso.schema.path('reservaId').options.ref, undefined);
  assert.ok(data.relaciones.every(r => r.tipo === 'referencia_logica_servidor' && !r.impuesta_por_motor));
});

test('export: distingue soporte, autenticación y negocio sin inflar el mínimo académico', async () => {
  const audit = model('AuditoriaAdministrativa', 'auditorias_administrativas', {});
  const db = database().db, original = db.collection;
  db.listCollections = () => ({ toArray: async () => ['productos', 'usuarios', 'auditorias_administrativas'].map(name => ({ name })) });
  db.collection = name => name === 'auditorias_administrativas' ? {
    countDocuments: async () => 0, indexes: async () => [{ name: '_id_', key: { _id: 1 } }],
  } : original(name);
  const data = await buildExport({ db, models: [...models, entry(audit)], root });
  assert.equal(data.resumen.tablas, 2);
  assert.equal(data.resumen.entidades_negocio, 1);
  assert.equal(data.resumen.registros_administracion_identidad, 1);
  assert.equal(data.esquemas.find(s => s.coleccion === 'usuarios').clasificacion, 'autenticacion');
  assert.equal(data.integridad.resultado, 'SIN_REFERENCIAS_OBSERVADAS');
  assert.equal(data.integridad.relaciones_con_datos, 0);
});

test('export: reporta conteos de referencias e índices faltantes; nunca devuelve muestras privadas', async () => {
  const db = database().db, original = db.collection;
  db.collection = name => ({ ...original(name),
    indexes: async () => [{ name: '_id_', key: { _id: 1 } }],
    aggregate: () => ({ toArray: async () => [{ referencias: 3, tipos_invalidos: 1, sin_destino: 2, otra_tienda: 1 }] }),
  });
  const data = await buildExport({ db, models, root });
  assert.equal(data.integridad.resultado, 'CON_OBSERVACIONES');
  assert.equal(data.integridad.indices_declarados_no_observados, 1);
  assert.ok(data.integridad.sin_destino > 0);
  assert.ok(data.integridad.otra_tienda > 0);
  assert.ok(data.tablas[0].indices_declarados_no_observados.some(i => i.unico));
  assert.equal(data.tablas[0].validador_mongo_presente, false);
  db.collection = name => ({ ...original(name), aggregate: () => ({ toArray: async () => [{ referencias: 1, privateEmail: 'private@example.invalid' }] }) });
  await assert.rejects(buildExport({ db, models, root }), /REFERENCE_COUNTS_INVALID/);
});

test('export: checkout explícito y salida confinada antes de abrir la base', async t => {
  const fs = require('node:fs'), os = require('node:os');
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'mio-export-args-'));
  t.after(() => {
    assert.equal(path.dirname(fs.realpathSync(folder)), fs.realpathSync(os.tmpdir()));
    assert.ok(path.basename(folder).startsWith('mio-export-args-'));
    fs.rmSync(folder, { recursive: true });
  });
  fs.mkdirSync(path.join(folder, 'scripts/dev'), { recursive: true });
  fs.writeFileSync(path.join(folder, 'scripts/dev/config.cjs'), 'module.exports = {};');
  assert.throws(() => argumentsFor(['--dev-root', folder], root));
  fs.mkdirSync(path.join(folder, '.git'));
  assert.throws(() => argumentsFor(['--dev-root', folder], root), /DEV_WORKTREE_REQUIRED/);
  fs.rmdirSync(path.join(folder, '.git'));
  fs.writeFileSync(path.join(folder, '.git'), 'gitdir: checkout-fixture');
  assert.equal(argumentsFor(['--dev-root', folder], root).root, fs.realpathSync(folder));
  for (const output of ['../secret.json', 'docs/../../secret.json', 'C:/secret.json', '.local/private.json']) {
    assert.throws(() => argumentsFor(['--dev-root', folder, '--output', output], root));
  }
  assert.equal(argumentsFor(['--dev-root', folder, '--output', 'docs/integracion/modelo-m10.json'], root).output,
    path.join(root, 'docs/integracion/modelo-m10.json'));
});

test('export: Mongo real detecta referencias rotas y otra tienda sin modificar documentos',
  { skip: !process.env.MIO_INIT_TEST_MONGOD }, async t => {
    const fs = require('node:fs'), os = require('node:os'), net = require('node:net');
    const { spawn } = require('node:child_process');
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'mio-modelo-export-'));
    const port = await new Promise((resolve, reject) => {
      const server = net.createServer(); server.on('error', reject);
      server.listen(0, '127.0.0.1', () => { const value = server.address().port; server.close(() => resolve(value)); });
    });
    const env = {};
    for (const key of ['SystemRoot','WINDIR','PATH','Path','TEMP','TMP','USERPROFILE','LOCALAPPDATA','APPDATA','COMSPEC','PATHEXT']) {
      if (process.env[key]) env[key] = process.env[key];
    }
    const child = spawn(process.env.MIO_INIT_TEST_MONGOD, ['--dbpath', folder, '--port', String(port),
      '--bind_ip', '127.0.0.1', '--quiet'], { env, windowsHide: true, stdio: 'ignore' });
    let connection;
    t.after(async () => {
      await connection?.close();
      if (child.exitCode === null) child.kill();
      if (child.exitCode === null) await new Promise(resolve => child.once('exit', resolve));
      assert.equal(path.dirname(fs.realpathSync(folder)), fs.realpathSync(os.tmpdir()));
      assert.ok(path.basename(folder).startsWith('mio-modelo-export-'));
      fs.rmSync(folder, { recursive: true });
    });
    let spawnError; child.on('error', error => { spawnError = error; });
    for (let i = 0; i < 40; i++) {
      if (spawnError) throw spawnError;
      try {
        connection = await mongoose.createConnection(`mongodb://127.0.0.1:${port}/mio_pruebas_modelo_m10`,
          { serverSelectionTimeoutMS: 300, autoCreate: false, autoIndex: false }).asPromise();
        break;
      } catch { await new Promise(resolve => setTimeout(resolve, 100)); }
    }
    assert.ok(connection, 'Mongo aislado no inició');
    const options = await connection.db.admin().command({ getCmdLineOpts: 1 });
    assert.equal(fs.realpathSync(options.parsed.storage.dbPath), fs.realpathSync(folder));
    const oid = () => new mongoose.Types.ObjectId(), seller = oid(), other = oid(), order = oid();
    await connection.db.collection('usuarios').insertMany([{ _id: seller, privateSecret: 'PRIVATE_SENTINEL' }, { _id: other }]);
    await connection.db.collection('pedidos').insertOne({ _id: order, vendedorId: other });
    await connection.db.collection('productos').insertMany([
      { vendedorId: seller, pedidoId: order }, { vendedorId: seller, pedidoId: oid() },
      { vendedorId: seller, pedidoId: 'invalid-reference' },
    ]);
    const request = oid();
    await connection.db.collection('solicitudes_apartado').insertOne({ _id: request, vendedorId: seller });
    await connection.db.collection('confirmaciones_compra').insertOne({ vendedorId: seller,
      lineas: [{ reservaId: request }, { reservaId: oid() }] });
    const orderModel = model('Pedido', 'pedidos', { vendedorId: ref('User') });
    const requestModel = model('SolicitudApartado', 'solicitudes_apartado', { vendedorId: ref('User') });
    const confirmationModel = model('ConfirmacionCompra', 'confirmaciones_compra', {
      vendedorId: ref('User'), lineas: [{ reservaId: ref('SolicitudApartado') }],
    });
    const data = await buildExport({ db: connection.db,
      models: [producto, usuario, orderModel, requestModel, confirmationModel].map(entry), root });
    const relation = data.integridad.comprobaciones.find(c => c.tabla === 'productos' && c.columna === 'pedidoId');
    assert.equal(relation.referencias, 3);
    assert.equal(relation.tipos_invalidos, 1);
    assert.equal(relation.sin_destino, 2);
    assert.equal(relation.otra_tienda, 1);
    const array = data.integridad.comprobaciones.find(c => c.tabla === 'confirmaciones_compra' && c.columna === 'lineas.reservaId');
    assert.equal(array.referencias, 2);
    assert.equal(array.sin_destino, 1);
    assert.equal(array.otra_tienda, 0);
    assert.equal(data.integridad.resultado, 'CON_OBSERVACIONES');
    assert.equal(await connection.db.collection('productos').countDocuments(), 3);
    assert.equal(JSON.stringify(data).includes('PRIVATE_SENTINEL'), false);
    assert.equal(JSON.stringify(data).includes(String(seller)), false);
  });
