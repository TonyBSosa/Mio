const { test } = require('node:test');
const assert = require('node:assert/strict');
const service = require('../src/services/authService');
const repo = require('../src/repositories/userRepository');
test('teléfono propio: normaliza, permite quitar y rechaza campos de privilegios u otra cuenta', async t => {
  const guardados = [];
  t.mock.method(repo, 'actualizarPorId', async (id, datos) => { guardados.push({id,datos}); return datos; });
  const u = { _id: 'cuenta-propia', rol: 'cliente' };
  assert.deepEqual(await service.guardarTelefono({ telefono: '+504 9999-8888' }, u), { telefono: '+50499998888' });
  assert.deepEqual(guardados[0], { id: 'cuenta-propia', datos: { telefono: '+50499998888' } });
  assert.deepEqual(await service.guardarTelefono({ telefono: '' }, u), { telefono: '' });
  for (const datos of [{ telefono: '+50499998888', rol: 'admin' }, { telefono: '+50499998888', _id: 'ajena' }, { telefono: { $ne: null } }, { telefono: 'javascript:alert(1)' }, { telefono: '9999' }]) {
    await assert.rejects(service.guardarTelefono(datos, u), { status: 400 });
  }
  await assert.rejects(service.guardarTelefono({ telefono: '' }, { _id: 'admin', rol: 'admin' }), { status: 403 });
  assert.equal(guardados.length, 2);
});
