const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.resolve(__dirname, '../../scripts/dev/prepare-admin.cjs'), 'utf8');
function harness() {
  const files = new Map(); let user, inserts = 0, closed = 0, rejectConnection = false;
  const users = { findOne: async filter => user && (filter.email ? user.email === filter.email : String(user._id) === String(filter._id)) ? user : null,
    insertOne: async doc => { assert.equal(user, undefined); user = doc; inserts++; } };
  const config = { local: '/fixture/.local', load: () => ({ instanceId: 'synthetic-instance' }),
    databaseConnection: async () => { if (rejectConnection) throw new Error('Instancia ajena'); return { db: { collection: name => { assert.equal(name, 'usuarios'); return users; } }, close: async () => { closed++; } }; } };
  const context = { module: { exports: {} }, process: { argv: [] }, console,
    require(name) {
      if (name === './config.cjs') return config;
      if (name === 'node:fs') return { existsSync: file => files.has(file), readFileSync: file => files.get(file),
        writeFileSync: (file, text, options) => { assert.equal(options.flag, 'wx'); assert.equal(options.mode, 0o600); assert.equal(files.has(file), false); files.set(file, text); } };
      if (name.includes('backend/node_modules/mongoose')) return require('mongoose');
      if (name.includes('backend/node_modules/bcryptjs')) return require('bcryptjs');
      return require(name);
    } };
  vm.runInNewContext(source, context);
  return { prepare: context.module.exports.prepare, files, get user() { return user; }, set user(u) { user = u; },
    get inserts() { return inserts; }, get closed() { return closed; }, reject() { rejectConnection = true; } };
}
test('administrador DEV: crea una sola cuenta fixture, acceso privado e idempotencia sin cambiar contraseña', async () => {
  const h = harness(); await h.prepare(); const password = h.user.password;
  assert.equal(h.user.rol, 'admin'); assert.deepEqual([...h.user.roles], ['admin']);
  assert.equal(h.user.email, 'admin@mio-dev.invalid'); assert.equal(h.inserts, 1);
  assert.ok(h.user.emailVerifiedAt); assert.equal(h.files.size, 1);
  await h.prepare(); assert.equal(h.inserts, 1); assert.equal(h.user.password, password); assert.equal(h.closed, 2);
});
test('administrador DEV: instancia ajena se rechaza antes de crear archivos o cuentas', async () => {
  const h = harness(); h.reject(); await assert.rejects(h.prepare()); assert.equal(h.files.size, 0); assert.equal(h.inserts, 0);
});
test('administrador DEV: cuenta existente sin acceso privado no se eleva ni recibe contraseña nueva', async () => {
  const h = harness(); h.user = { _id: '507f1f77bcf86cd799439901', email: 'other@example.invalid', rol: 'cliente', password: 'sin-modificar' };
  await assert.rejects(h.prepare()); assert.equal(h.user.rol, 'cliente'); assert.equal(h.user.password, 'sin-modificar');
  assert.equal(h.files.size, 0); assert.equal(h.inserts, 0); assert.equal(h.closed, 1);
});
test('administrador DEV: fixture alterado no se reactiva ni se restablece', async () => {
  const h = harness(); await h.prepare(); h.user.estado = 'inactivo';
  await assert.rejects(h.prepare()); assert.equal(h.user.estado, 'inactivo'); assert.equal(h.inserts, 1);
});
