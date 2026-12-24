const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const express = require('express');
const jwt = require('jsonwebtoken');

const { renovarToken } = require('../src/services/sessionService');
const Sesion = require('../src/models/sesion');
const IdentidadExterna = require('../src/models/identidadExterna');

test('renovarToken impone tope absoluto de 8 horas y rechaza sesiones antiguas', async (t) => {
  process.env.JWT_SECRET = 'test-secret-key-at-least-48-characters-long-for-infra-06d';
  const origFindOne = Sesion.findOne;
  const origFindOneAndUpdate = Sesion.findOneAndUpdate;
  const origIdentidadExists = IdentidadExterna.exists;

  let mockAuthAt = new Date(Date.now() - 10 * 3600 * 1000); // 10 horas atrás (> 8h)
  Sesion.findOne = () => ({
    lean: async () => ({
      _id: '507f1f77bcf86cd799439020',
      usuarioId: '507f1f77bcf86cd799439011',
      credentialVersion: 'v1',
      authenticatedAt: mockAuthAt,
      expiresAt: new Date(Date.now() + 60000),
    }),
  });
  Sesion.findOneAndUpdate = async (_f, update) => ({
    _id: '507f1f77bcf86cd799439020',
    expiresAt: update.$set.expiresAt,
  });
  IdentidadExterna.exists = async () => true;
  t.after(() => {
    Sesion.findOne = origFindOne;
    Sesion.findOneAndUpdate = origFindOneAndUpdate;
    IdentidadExterna.exists = origIdentidadExists;
  });

  const seller = { _id: '507f1f77bcf86cd799439011', rol: 'vendedor', estado: 'activo', credentialVersion: 'v1', emailVerifiedAt: new Date() };

  // 1. Sesión con >= 8 horas desde authenticatedAt debe ser rechazada
  assert.equal(await renovarToken(seller, '507f1f77bcf86cd799439020'), null);

  // 2. Sesión con 7h50m solo puede extenderse hasta authenticatedAt + 8h (10m restantes)
  mockAuthAt = new Date(Date.now() - (7 * 3600 + 50 * 60) * 1000);
  const res = await renovarToken(seller, '507f1f77bcf86cd799439020');
  assert.ok(res?.token);
  const maxAllowed = +mockAuthAt + 8 * 3600 * 1000;
  assert.ok(+new Date(res.expiresAt) <= maxAllowed + 1000);
});

test('GET /api/admin/infra/capacity exige rol admin y separa capacidades', async (t) => {
  process.env.JWT_SECRET = 'test-secret-key-at-least-48-characters-long-for-infra-06d';
  const User = require('../src/models/users');
  const origFindById = User.findById;
  const origSesionFindOne = Sesion.findOne;

  let mockUser = { _id: '507f1f77bcf86cd799439011', rol: 'admin', roles: ['admin'], estado: 'activo', credentialVersion: 1, emailVerifiedAt: new Date() };
  User.findById = async () => mockUser;
  Sesion.findOne = async () => ({ _id: '507f1f77bcf86cd799439012', usuarioId: mockUser._id, activeRole: mockUser.rol, credentialVersion: 1, expiresAt: new Date(Date.now() + 60000) });
  t.after(() => { User.findById = origFindById; Sesion.findOne = origSesionFindOne; });

  const app = express();
  app.use('/api/admin/infra', require('../src/infra/infraRoutes'));
  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => new Promise((r) => server.close(r)));
  const port = server.address().port;
  const token = jwt.sign({ id: mockUser._id, sid: '507f1f77bcf86cd799439012', cv: 1 }, process.env.JWT_SECRET);

  assert.equal((await fetch(`http://127.0.0.1:${port}/api/admin/infra/capacity`)).status, 401);

  mockUser = { ...mockUser, rol: 'vendedor', roles: ['vendedor'] };
  assert.equal((await fetch(`http://127.0.0.1:${port}/api/admin/infra/capacity`, { headers: { Authorization: `Bearer ${token}` } })).status, 403);

  mockUser = { ...mockUser, rol: 'admin', roles: ['admin'] };
  const res = await fetch(`http://127.0.0.1:${port}/api/admin/infra/capacity`, { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.productionCapacity.status, 'NO_DISPONIBLE');
  assert.equal(body.locallyProven.maxConcurrentSimulatedSellers, 25);
  assert.equal(body.locallyProven.windowMinutes, 30);
  assert.equal(body.sustainedProven.durationMinutes, 60);
  assert.equal(body.sustainedProven.commentsProcessed, 6000);
  assert.equal(body.sustainedProven.reservationsConfirmed, 100);
  const saved = { ...process.env };
  t.after(() => { process.env = saved; });
  process.env.NODE_ENV = 'production';
  delete process.env.INFRA_ENABLED;
  delete process.env.INFRA_PERSISTENCE_ENABLED;
  const base = 'http://127.0.0.1:' + port + '/api/admin/infra';
  const headers = {Authorization: 'Bearer ' + token};
  assert.equal((await fetch(base + '/runtime', {headers})).status,404);
  process.env.INFRA_ENABLED = 'true';
  assert.equal((await fetch(base + '/runtime', {headers})).status,200);
  const post = () => fetch(base + '/alerts/test-notify', {method:'POST',headers});
  assert.equal((await post()).status,403);
  process.env.INFRA_PERSISTENCE_ENABLED = 'true';
  assert.equal((await post()).status,200);
  process.env.INFRA_ENABLED = 'invalid';
  assert.equal((await post()).status,404);
});
