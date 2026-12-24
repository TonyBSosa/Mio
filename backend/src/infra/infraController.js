const infraService = require('./infraService');
const providerInventory = require('./providerInventoryService');
const costService = require('./costService');
const profitabilityService = require('./profitabilityService');
const growthService = require('./growthService');
const alertService = require('./alertService');
const retentionService = require('./retentionService');
const telemetryPersistence = require('./telemetryPersistenceService');

const VALID_PERIODS = new Set(['realtime', '15m', '1h', 'today', '7d', '30d', '90d', 'custom']);

function validatePeriod(raw) {
  if (raw === undefined || raw === '') return 'today';
  if (typeof raw !== 'string' || !VALID_PERIODS.has(raw)) {
    throw Object.assign(new Error('Periodo inválido'), { status: 400, mensaje: 'Periodo de consulta inválido' });
  }
  return raw;
}

function assertSafeBody(body) {
  if (body === undefined || body === null) return {};
  if (typeof body !== 'object' || Array.isArray(body)) {
    throw Object.assign(new Error('Cuerpo inválido'), { status: 400, mensaje: 'Se esperaba un objeto JSON válido' });
  }
  const serialized = JSON.stringify(body);
  if (serialized.length > 32768) {
    throw Object.assign(new Error('Payload excesivo'), { status: 400, mensaje: 'El cuerpo de la solicitud excede el límite permitido (32 KB)' });
  }
  const hasUnsafeKeys = (obj) => {
    if (!obj || typeof obj !== 'object') return false;
    for (const k of Object.keys(obj)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype' || k.startsWith('$')) return true;
      if (typeof obj[k] === 'object' && hasUnsafeKeys(obj[k])) return true;
    }
    return false;
  };
  if (hasUnsafeKeys(body)) {
    throw Object.assign(new Error('Claves no permitidas'), { status: 400, mensaje: 'Parámetros no permitidos en la solicitud' });
  }
  return body;
}

const handle = (fn) => async (req, res) => {
  try {
    if (req.method === 'POST' || req.method === 'PUT') {
      assertSafeBody(req.body);
    }
    res.json(await fn(req));
  } catch (e) {
    res
      .status([400, 401, 403, 404].includes(e.status) ? e.status : 503)
      .json({ mensaje: e.status ? e.mensaje : 'Observabilidad no disponible temporalmente' });
  }
};

module.exports = {
  overview: handle((req) => infraService.getOverview(validatePeriod(req.query?.period))),
  runtime: handle(() => infraService.getRuntime()),
  http: handle(() => infraService.getHttp()),
  socket: handle(() => infraService.getSocket()),
  database: handle(() => infraService.getDatabase()),
  health: handle(() => infraService.getHealth()),
  live: handle((req) => infraService.getLive({
    statusFilter: typeof req.query?.status === 'string' ? req.query.status : '',
    providerFilter: typeof req.query?.provider === 'string' ? req.query.provider : '',
    modeFilter: typeof req.query?.mode === 'string' ? req.query.mode : '',
    search: typeof req.query?.q === 'string' ? req.query.q.slice(0, 60) : '',
  })),
  liveDetail: handle((req) => infraService.getLiveDetail(String(req.params?.id || ''))),
  providers: handle(() => providerInventory.listProviders()),
  updateProvider: handle((req) => providerInventory.updateProvider(String(req.params?.id || ''), req.body || {}, { id: req.usuario?._id })),
  providerHistory: handle((req) => providerInventory.getProviderHistory(String(req.params?.id || ''))),
  capacity: handle(() => infraService.getCapacity()),
  costs: handle((req) => costService.getCostsDashboard(typeof req.query?.profile === 'string' ? req.query.profile : 'normal')),
  updateCostsConfig: handle((req) => costService.updateEconomicConfig(req.body || {}, { id: req.usuario?._id })),
  simulateCosts: handle((req) => costService.simulate(req.body || {})),
  saveCostScenario: handle((req) => costService.saveScenario(req.body || {}, { id: req.usuario?._id })),
  deleteCostScenario: handle((req) => costService.deleteScenario(String(req.params?.id || ''))),
  addLedgerEntry: handle((req) => costService.addLedgerEntry(req.body || {}, { id: req.usuario?._id })),
  profitability: handle(() => profitabilityService.getProfitabilityDashboard()),
  simulateProfitability: handle((req) => profitabilityService.simulate(req.body || {})),
  saveProfitabilityScenario: handle((req) => profitabilityService.saveScenario(req.body || {}, { id: req.usuario?._id })),
  duplicateProfitabilityScenario: handle((req) => profitabilityService.duplicateScenario(String(req.params?.id || ''), { id: req.usuario?._id })),
  deleteProfitabilityScenario: handle((req) => profitabilityService.deleteScenario(String(req.params?.id || ''))),
  growth: handle((req) => growthService.getGrowthDashboard({
    scenario: typeof req.query?.scenario === 'string' ? req.query.scenario : 'base',
    horizon: req.query?.horizon,
  })),
  planFounders: handle((req) => growthService.planFounders(req.body || {})),
  alerts: handle((req) => alertService.getAlertsDashboard({
    category: typeof req.query?.category === 'string' ? req.query.category : '',
    severity: typeof req.query?.severity === 'string' ? req.query.severity : '',
    state: typeof req.query?.state === 'string' ? req.query.state : '',
  })),
  updateAlertRule: handle((req) => alertService.updateRule(String(req.params?.ruleId || ''), req.body || {})),
  updateIncidentState: handle((req) => alertService.updateIncidentState(String(req.params?.id || ''), req.body?.state)),
  updateAlertPreferences: handle((req) => alertService.updatePreferences(req.body || {})),
  testAlertNotify: handle(() => alertService.testNotifyMock()),
  retention: handle((req) => telemetryPersistence.getRetentionDashboard(req.query?.days)),
  updateRetentionConfig: handle((req) => retentionService.updateRetentionConfig(req.body || {})),
  cleanupRetention: handle((req) => retentionService.cleanupExpiredTelemetry({ aggressive: Boolean(req.body?.aggressive) })),
  flushRetention: handle(() => telemetryPersistence.flushCurrentSnapshot()),
};
