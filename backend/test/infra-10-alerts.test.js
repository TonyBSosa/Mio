const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const http = require('node:http');

const { createAlertEngine } = require('../src/infra/alertEngine');
const { ExternalNotifier } = require('../src/infra/externalNotifier');
const { buildRecommendationsAndUpgrades } = require('../src/infra/growthEngine');
const infraRoutes = require('../src/infra/infraRoutes');

test('INFRA-10 Bloque 1: margen de contribucion en ampliaciones distingue de ingreso bruto', () => {
  const { upgradeEvaluations } = buildRecommendationsAndUpgrades({
    realMetrics: { registeredSellers: { value: 5 } },
    stages: [],
    economicConfig: { exchangeRateHnl: 27 },
    contributionPerPayingUsd: 6.75,
  });
  const starter = upgradeEvaluations.find((u) => u.upgradeName.includes('Render Starter'));
  // $7 / $6.75 = 1.037 -> 2 vendedores de pago necesarios
  assert.equal(starter.payingSellersNeeded, 2);
});

test('INFRA-10: superacion temporal sin alerta prematura, sostenida, deduplicacion e histeresis', () => {
  const engine = createAlertEngine();

  // Regla infra-ram-rss requiere minDurationSamples: 2 y threshold 410 MB (histeresis 0.85 -> < 348.5 MB)
  const s1 = engine.evaluateSample({ 'proc.rssMb': 430 }, 'inst-1');
  assert.equal(s1.newIncidents.length, 0);

  // Baja antes de sostenerse -> no abre alerta
  const s2 = engine.evaluateSample({ 'proc.rssMb': 200 }, 'inst-1');
  assert.equal(s2.newIncidents.length, 0);

  // Dos muestras sostenidas -> abre 1 incidente
  engine.evaluateSample({ 'proc.rssMb': 420 }, 'inst-1');
  const s3 = engine.evaluateSample({ 'proc.rssMb': 435 }, 'inst-1');
  assert.equal(s3.newIncidents.length, 1);

  // Siguiente muestra -> deduplicacion (incrementa repeatCount, no crea nuevo)
  const s4 = engine.evaluateSample({ 'proc.rssMb': 440 }, 'inst-1');
  assert.equal(s4.newIncidents.length, 0);
  assert.equal(engine.listIncidents()[0].repeatCount, 2);

  // Baja a 380 MB (> 348.5 histeresis) -> sigue abierto sin flapping
  const s5 = engine.evaluateSample({ 'proc.rssMb': 380 }, 'inst-1');
  assert.equal(s5.autoRecovered.length, 0);

  // Baja a 300 MB (< 348.5 histeresis) -> recuperacion automatica
  const s6 = engine.evaluateSample({ 'proc.rssMb': 300 }, 'inst-1');
  assert.equal(s6.autoRecovered.length, 1);
  assert.equal(s6.autoRecovered[0].resolutionType, 'auto_recovered');
});

test('INFRA-10: silenciamiento, reconocimiento manual, metricas desconocidas y fallos simultaneos', () => {
  const engine = createAlertEngine();

  // Metricas null/desconocidas no disparan alertas
  const unk = engine.evaluateSample({ 'proc.rssMb': null, 'economics.budgetUsagePercent': null }, 'inst-2');
  assert.equal(unk.newIncidents.length, 0);

  // Silenciar regla de presupuesto
  engine.updateRule('econ-budget-exceeded', { silenceMinutes: 30 });
  const silenced = engine.evaluateSample({ 'economics.budgetUsagePercent': 150 }, 'inst-2');
  assert.equal(silenced.newIncidents.length, 0);

  // Fallos simultaneos: MongoDB caido + Euler cuota agotada
  const multi = engine.evaluateSample({ 'mongo.disconnected': 1, 'providers.maxUsedPercent': 100 }, 'inst-2');
  assert.ok(multi.newIncidents.length >= 2);
  const incId = multi.newIncidents[0].id;
  const ack = engine.updateIncidentState(incId, 'acknowledged');
  assert.equal(ack.state, 'acknowledged');
  const res = engine.updateIncidentState(incId, 'resolved');
  assert.equal(res.resolutionType, 'manual');
});

test('INFRA-10: adaptador Brevo deshabilitado por defecto, mocks y proteccion contra tormenta', async () => {
  const notifier = new ExternalNotifier();
  assert.equal(notifier.snapshot().preferences.externalEnabled, false);

  const realAttempt = await notifier.dispatch({ id: 'INC-1', ruleId: 'r1', severity: 'critical', title: 'Test' });
  assert.equal(realAttempt.sent, false);
  assert.equal(realAttempt.reason, 'adapter_disabled_by_default');

  let mockCalls = 0;
  notifier.setMockTransport(() => { mockCalls += 1; });
  const mock1 = await notifier.dispatch({ id: 'INC-1', ruleId: 'r1', severity: 'critical', title: 'Test' }, { dryRun: true });
  assert.equal(mock1.sent, true);
  assert.equal(mockCalls, 1);

  // Tormenta misma regla bloqueada por cooldown
  const storm = await notifier.dispatch({ id: 'INC-2', ruleId: 'r1', severity: 'critical', title: 'Storm' }, { dryRun: true });
  assert.equal(storm.sent, false);
  assert.equal(storm.reason, 'cooldown_active');
});

test('INFRA-10: rutas /api/admin/infra/alerts exigen autenticacion administrativa', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/admin/infra', infraRoutes);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/admin/infra/alerts`);
    assert.equal(res.status, 401);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
