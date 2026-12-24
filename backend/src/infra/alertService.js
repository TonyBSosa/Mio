const { performance } = require('node:perf_hooks');
const config = require('./config');
const { processCollector } = require('./processCollector');
const { httpCollector } = require('./httpCollector');
const { socketCollector } = require('./socketCollector');
const { mongoCollector } = require('./mongoCollector');
const { liveCollector } = require('./liveCollector');
const providerInventory = require('./providerInventoryService');
const costService = require('./costService');
const retentionService = require('./retentionService');
const telemetryPersistence = require('./telemetryPersistenceService');
const { createAlertEngine } = require('./alertEngine');
const { ExternalNotifier } = require('./externalNotifier');

const engine = createAlertEngine();
const notifier = new ExternalNotifier();

const EVAL_COOLDOWN_MS = 15000;
let lastEvalAt = 0;
let evalCount = 0;
let lastEvalDurationMs = 0;
let lastEngineOnlyMs = 0;

async function collectNormalizedMetrics() {
  const proc = processCollector.snapshot();
  const http = httpCollector.snapshot();
  const sock = socketCollector.snapshot();
  const db = await mongoCollector.snapshot();
  const live = liveCollector.snapshot();

  let providersDash = null;
  let costsDash = null;
  let telemetryStorage = null;
  try {
    [providersDash, costsDash, telemetryStorage] = await Promise.all([
      providerInventory.listProviders(),
      costService.getCostsDashboard('normal'),
      retentionService.measureTelemetryStorage(false),
    ]);
  } catch {
    // No bloquear evaluación operativa si falla consulta auxiliar.
  }

  const maxProviderPct = (providersDash?.providers || []).reduce((max, p) => {
    for (const r of p.resources || []) {
      const pct = r.evaluation?.usedPercent;
      if (typeof pct === 'number' && pct > max) max = pct;
    }
    return max;
  }, 0);

  const budgetUsd = costsDash?.header?.monthlyBudgetUsd ?? 0;
  const estUsd = costsDash?.header?.estimatedMonthlyUsd ?? 0;
  const budgetUsagePercent = budgetUsd > 0 ? Math.round((estUsd / budgetUsd) * 10000) / 100 : null;

  return {
    'proc.rssMb': proc.nodeProcess?.latest?.rssMb ?? null,
    'proc.eventLoopDelayP95Ms': proc.nodeProcess?.latest?.eventLoopDelayP95Ms ?? null,
    'http.p95Ms': http.commercial?.latency?.p95Ms ?? null,
    'http.error5xxRate': http.commercial?.errorRatePercent ?? null,
    'mongo.disconnected': db.state === 'connected' ? 0 : 1,
    'socket.activeConnections': sock.activeConnections ?? null,
    'live.interruptedCount': live.globalStats?.interrupted ?? 0,
    'live.discardedTotal': (live.captures || []).reduce((acc, c) => acc + (c.events?.rejectedByLimits || 0) + (c.events?.droppedLocal || 0), 0),
    'providers.maxUsedPercent': providersDash ? maxProviderPct : null,
    'providers.unavailableCount': providersDash?.summary?.unmeasuredCount ?? null,
    'economics.budgetUsagePercent': budgetUsagePercent,
    'telemetry.budgetUsedPercent': telemetryStorage?.usedPercent ?? null,
  };
}

async function evaluateIfDue(force = false) {
  const now = Date.now();
  if (!force && now - lastEvalAt < EVAL_COOLDOWN_MS) {
    return { skipped: true };
  }
  const t0 = performance.now();
  const metrics = await collectNormalizedMetrics();
  const tEngine = performance.now();
  const res = engine.evaluateSample(metrics, config.INSTANCE_ID || 'local');
  lastEngineOnlyMs = Math.round((performance.now() - tEngine) * 1000) / 1000;
  for (const inc of res.newIncidents) {
    await notifier.dispatch(inc);
    await telemetryPersistence.persistIncidentTransition(inc);
  }
  for (const rec of res.autoRecovered) {
    await telemetryPersistence.persistIncidentTransition(rec);
  }
  lastEvalDurationMs = Math.round((performance.now() - t0) * 1000) / 1000;
  lastEvalAt = now;
  evalCount += 1;
  return { skipped: false, ...res };
}

async function getAlertsDashboard(filters = {}) {
  await evaluateIfDue(false);
  return {
    updatedAt: new Date().toISOString(),
    instanceId: config.INSTANCE_ID,
    historyLostOnRestart: true,
    selfMonitoringNote:
      'Un proceso Node.js no puede garantizar la detección de su propia caída mientras está detenido. Se requiere monitor externo independiente para disponibilidad 24/7 (sin evadir suspensión de Render Free).',
    summary: engine.getSummary(),
    rules: engine.listRules(),
    incidents: engine.listIncidents(filters),
    notifications: notifier.snapshot(),
    overhead: {
      evalCount,
      lastEvalDurationMs,
      lastEngineOnlyMs,
      evalCooldownSec: EVAL_COOLDOWN_MS / 1000,
      extraMongoQueriesPerEval: 0,
      note: 'lastEvalDurationMs incluye lecturas asíncronas en frío de proveedores/MongoDB; lastEngineOnlyMs mide exclusivamente la evaluación de reglas en CPU.',
    },
  };
}

async function getSummaryOnly() {
  await evaluateIfDue(false);
  return engine.getSummary();
}

module.exports = {
  evaluateIfDue,
  getAlertsDashboard,
  getSummaryOnly,
  updateRule: (ruleId, patch) => engine.updateRule(ruleId, patch),
  updateIncidentState: (id, state) => engine.updateIncidentState(id, state),
  updatePreferences: (patch) => notifier.setPreferences(patch),
  testNotifyMock: (incident) => notifier.dispatch(incident || { id: 'INC-MOCK', ruleId: 'mock-test', severity: 'critical', title: 'Prueba mock sin envío real' }, { dryRun: true }),
  _engineForTests: engine,
  _notifierForTests: notifier,
};
