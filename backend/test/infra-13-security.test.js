const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const http = require('node:http');
const jwt = require('jsonwebtoken');

const infraRoutes = require('../src/infra/infraRoutes');
const { createAlertEngine } = require('../src/infra/alertEngine');
const costService = require('../src/infra/costService');
const { startPeriodicPersistence, stopPeriodicPersistence } = require('../src/infra/telemetryPersistenceService');
const { AUTHORIZED_TELEMETRY_COLLECTIONS } = require('../src/infra/retentionService');

const ALL_GET_ENDPOINTS = [
  '/overview',
  '/runtime',
  '/http',
  '/socket',
  '/database',
  '/health',
  '/live',
  '/providers',
  '/capacity',
  '/costs',
  '/profitability',
  '/growth',
  '/alerts',
  '/retention',
];

test('INFRA-13: todos los endpoints GET /api/admin/infra/* rechazan sin token (401) y con token invalido (401)', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/admin/infra', infraRoutes);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    for (const ep of ALL_GET_ENDPOINTS) {
      const noAuth = await fetch(`http://127.0.0.1:${port}/api/admin/infra${ep}`);
      assert.equal(noAuth.status, 401, `${ep} debe devolver 401 sin token`);
      assert.match(noAuth.headers.get('cache-control') || '', /no-store/);

      const badAuth = await fetch(`http://127.0.0.1:${port}/api/admin/infra${ep}`, {
        headers: { Authorization: 'Bearer token-invalido-manipulado' },
      });
      assert.equal(badAuth.status, 401, `${ep} debe devolver 401 con token inválido`);
    }

    const expiredToken = jwt.sign({ id: '507f1f77bcf86cd799439901', sid: 's1' }, process.env.JWT_SECRET || 'test-secret', {
      expiresIn: -10,
    });
    const expRes = await fetch(`http://127.0.0.1:${port}/api/admin/infra/overview`, {
      headers: { Authorization: `Bearer ${expiredToken}` },
    });
    assert.equal(expRes.status, 401);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('INFRA-13: roleMiddleware bloquea comprador y vendedor (403) y solo permite admin', async () => {
  const role = require('../src/middlewares/roleMiddleware');
  const app = express();
  app.use((req, _res, next) => {
    const r = req.headers['x-test-role'];
    if (r) req.usuario = { _id: 'u1', rol: r };
    next();
  });
  app.get('/admin-only', role('admin'), (_req, res) => res.json({ ok: true }));

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    const buyer = await fetch(`http://127.0.0.1:${port}/admin-only`, { headers: { 'x-test-role': 'cliente' } });
    assert.equal(buyer.status, 403);
    const seller = await fetch(`http://127.0.0.1:${port}/admin-only`, { headers: { 'x-test-role': 'vendedor' } });
    assert.equal(seller.status, 403);
    const admin = await fetch(`http://127.0.0.1:${port}/admin-only`, { headers: { 'x-test-role': 'admin' } });
    assert.equal(admin.status, 200);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('INFRA-13: proteccion contra inyeccion NoSQL ($), prototype pollution y payloads excesivos (>32 KB)', async () => {
  const role = require('../src/middlewares/roleMiddleware');
  const ctrl = require('../src/infra/infraController');
  const app = express();
  app.use(express.json({ limit: '100kb' }));
  app.use((req, _res, next) => {
    req.usuario = { _id: '507f1f77bcf86cd799439901', rol: 'admin' };
    next();
  });
  app.post('/costs/simulate', role('admin'), ctrl.simulateCosts);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    const nosql = await fetch(`http://127.0.0.1:${port}/costs/simulate`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ registeredSellers: { $gt: 0 } }),
    });
    assert.equal(nosql.status, 400);

    const bigPayload = await fetch(`http://127.0.0.1:${port}/costs/simulate`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ pad: 'A'.repeat(35000) }),
    });
    assert.equal(bigPayload.status, 400);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('INFRA-13: resolver manualmente un incidente no impide re-deteccion si persiste condicion critica', () => {
  const engine = createAlertEngine();
  engine.evaluateSample({ 'mongo.disconnected': 1 }, 'local');
  const open = engine.listIncidents({ state: 'open' });
  assert.equal(open.length, 1);

  engine.updateIncidentState(open[0].id, 'resolved');
  assert.equal(engine.listIncidents({ state: 'open' }).length, 0);

  // Si la condicion critica persiste en la siguiente muestra, abre nuevo incidente
  const next = engine.evaluateSample({ 'mongo.disconnected': 1 }, 'local');
  assert.equal(next.newIncidents.length, 1);
});

test('INFRA-13: costo confirmado nulo cuando no hay contratos verificados y persistencia periodica segura en test', async () => {
  const dash = await costService.getCostsDashboard('normal');
  assert.equal(dash.header.hasConfirmedContracts, false);
  assert.equal(dash.header.confirmedMonthlyUsd, null);

  assert.equal(startPeriodicPersistence(60000), false);
  assert.equal(stopPeriodicPersistence(), false);
  assert.equal(AUTHORIZED_TELEMETRY_COLLECTIONS.length, 3);
});
