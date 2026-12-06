const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { structure, buildExport, run } = require('../src/scripts/exportarModeloDatos');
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
  } : originalCollection(nombre);
  const data = await buildExport({ db, models, root });
  assert.equal(data.control_acceso, 'servidor');
  assert.equal(data.verificacion_path, 'backend/src/services/comprobanteService.js');
  assert.equal(data.tablas.filter(t => t.control_acceso === 'servidor').length, 2);
});
