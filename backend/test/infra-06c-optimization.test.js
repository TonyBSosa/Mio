const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const express = require('express');
const jwt = require('jsonwebtoken');

const { renovarToken } = require('../src/services/sessionService');
const Sesion = require('../src/models/sesion');
const IdentidadExterna = require('../src/models/identidadExterna');

test('renovarToken extiende Sesion vigente, rechaza revocadas/bloqueadas y conserva seguridad', async (t) => {
  process.env.JWT_SECRET = 'test-secret-key-at-least-48-characters-long-for-infra-06c';
  const origFindOne = Sesion.findOne;
  const origFindOneAndUpdate = Sesion.findOneAndUpdate;
  const origIdentidadExists = IdentidadExterna.exists;

  let mockSession = {
    _id: '507f1f77bcf86cd799439020',
    usuarioId: '507f1f77bcf86cd799439011',
    credentialVersion: 'v1',
    authenticatedAt: new Date(),
    expiresAt: new Date(Date.now() + 60000),
  };

  Sesion.findOne = () => ({ lean: async () => mockSession });
  Sesion.findOneAndUpdate = async (filter) => {
    if (!mockSession || filter.credentialVersion !== mockSession.credentialVersion) return null;
    return mockSession;
  };
  IdentidadExterna.exists = async () => true;
  t.after(() => {
    Sesion.findOne = origFindOne;
    Sesion.findOneAndUpdate = origFindOneAndUpdate;
    IdentidadExterna.exists = origIdentidadExists;
  });

  const activeSeller = {
    _id: '507f1f77bcf86cd799439011',
    rol: 'vendedor',
    estado: 'activo',
    credentialVersion: 'v1',
    emailVerifiedAt: new Date(),
  };

  // 1. Renovación válida
  const renewed = await renovarToken(activeSeller, mockSession._id);
  assert.ok(renewed?.token);
  const decoded = jwt.verify(renewed.token, process.env.JWT_SECRET);
  assert.equal(decoded.sid, mockSession._id);
  assert.equal(decoded.cv, 'v1');

  // 2. Usuario bloqueado / suspendido -> null
  assert.equal(await renovarToken({ ...activeSeller, estado: 'bloqueado' }, mockSession._id), null);

  // 3. Sesión revocada (no encontrada) -> null
  mockSession = null;
  assert.equal(await renovarToken(activeSeller, '507f1f77bcf86cd799439020'), null);
});

test('authRoutes permite 25 cuentas distintas desde la misma IP pero bloquea >15 intentos a la misma cuenta', async (t) => {
  process.env.JWT_SECRET = 'test-secret-key-at-least-48-characters-long-for-infra-06c';
  const authService = require('../src/services/authService');
  const origLogin = authService.login;
  authService.login = async () => {
    throw Object.assign(new Error('Credenciales invalidas'), { status: 401 });
  };
  t.after(() => { authService.login = origLogin; });

  const app = express();
  app.use(express.json());
  app.use('/api/auth', require('../src/routes/authRoutes'));
  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => new Promise((r) => server.close(r)));
  const port = server.address().port;

  // 25 vendedores distintos desde 127.0.0.1 -> ninguno recibe 429
  for (let i = 1; i <= 25; i++) {
    const res = await fetch(`http://127.0.0.1:${port}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: `vendedor-${i}@mio-test.invalid`, password: 'wrong' }),
    });
    assert.equal(res.status, 401, `Cuenta ${i} no debe recibir 429`);
  }

  // 16 intentos sobre la MISMA cuenta desde 127.0.0.1 -> el intento 16 recibe 429
  let got429 = false;
  for (let i = 1; i <= 16; i++) {
    const res = await fetch(`http://127.0.0.1:${port}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'objetivo-unico@mio-test.invalid', password: 'wrong' }),
    });
    if (res.status === 429) got429 = true;
  }
  assert.equal(got429, true);
});
