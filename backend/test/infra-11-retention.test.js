const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const http = require('node:http');
const mongoose = require('mongoose');

const {
  AUTHORIZED_TELEMETRY_COLLECTIONS,
  projectTelemetryStorage,
  updateRetentionConfig,
} = require('../src/infra/retentionService');
const { chooseResolution, flushCurrentSnapshot } = require('../src/infra/telemetryPersistenceService');
const { createAlertEngine } = require('../src/infra/alertEngine');
const infraRoutes = require('../src/infra/infraRoutes');

test('INFRA-11: resolucion automatica por rango de consulta', () => {
  assert.equal(chooseResolution(1), 'minute');
  assert.equal(chooseResolution(3), 'minute');
  assert.equal(chooseResolution(7), 'hour');
  assert.equal(chooseResolution(30), 'hour');
  assert.equal(chooseResolution(90), 'day');
  assert.equal(chooseResolution(365), 'day');
});

test('INFRA-11: lista blanca de limpieza protege colecciones comerciales y auditorias', () => {
  assert.deepEqual(AUTHORIZED_TELEMETRY_COLLECTIONS, [
    'infra_telemetry_buckets',
    'infra_incidents',
    'infra_live_summaries',
  ]);
  assert.equal(AUTHORIZED_TELEMETRY_COLLECTIONS.includes('pedidos'), false);
  assert.equal(AUTHORIZED_TELEMETRY_COLLECTIONS.includes('productos'), false);
  assert.equal(AUTHORIZED_TELEMETRY_COLLECTIONS.includes('auditorias_administrativas'), false);
});

test('INFRA-11: proyeccion de almacenamiento 7/30/90/365d con 5, 25 y 100 vendedores converge bajo 35 MB', () => {
  const proj = projectTelemetryStorage({
    telemetryBudgetMb: 35,
    minuteRetentionDays: 3,
    hourRetentionDays: 30,
    dayRetentionDays: 365,
  });
  assert.equal(proj.length, 3);
  for (const profile of proj) {
    const day365 = profile.projections.find((p) => p.days === 365);
    assert.ok(day365.totalMb < 35, `Esperado < 35 MB para ${profile.activeSellers} vendedores, obtuvo ${day365.totalMb}`);
    assert.equal(day365.steadyStateReached, true);
    assert.equal(day365.within35MbBudget, true);
  }
});

test('INFRA-11: alerta de presupuesto de telemetria >=80%', () => {
  const engine = createAlertEngine();
  const res = engine.evaluateSample({ 'telemetry.budgetUsedPercent': 85 }, 'local');
  assert.ok(res.newIncidents.some((i) => i.ruleId === 'telemetry-budget-warning'));
});

test('INFRA-11: fallo de MongoDB usa buffer acotado sin bloquear ni lanzar error', async () => {
  if (mongoose.connection.readyState !== 1) {
    const res = await flushCurrentSnapshot();
    assert.equal(res.persisted, false);
    assert.equal(res.reason, 'db_disconnected');
    assert.ok(res.buffered >= 1);

    await assert.rejects(
      () => updateRetentionConfig({ telemetryBudgetMb: 999 }),
      (err) => err.status === 503 || err.status === 400,
    );
  }
});

test('INFRA-11: rutas /api/admin/infra/retention exigen autenticacion administrativa', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/admin/infra', infraRoutes);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/admin/infra/retention`);
    assert.equal(res.status, 401);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
