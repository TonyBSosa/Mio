const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const express = require('express');
const jwt = require('jsonwebtoken');

const { evaluateResourceQuota, daysInMonth } = require('../src/infra/quotaEngine');
const { ServiceCollectors } = require('../src/infra/serviceCollectors');
const { queryReadOnlyAdapter } = require('../src/infra/providerAdapters');
const { validateSafeHttpsUrl, listProviders, updateProvider } = require('../src/infra/providerInventoryService');

test('quotaEngine maneja cero, desconocido, ilimitado, agotado, exceso, acumulativo y meses distintos', () => {
  assert.equal(daysInMonth(new Date('2026-02-15T00:00:00Z')), 28);
  assert.equal(daysInMonth(new Date('2024-02-15T00:00:00Z')), 29);
  assert.equal(daysInMonth(new Date('2026-04-15T00:00:00Z')), 30);

  // Consumo cero
  const zero = evaluateResourceQuota({ consumed: 0, limit: 300, quotaType: 'daily', daysObserved: 0.5 });
  assert.equal(zero.trafficLight, 'normal');
  assert.equal(zero.usedPercent, 0);
  assert.equal(zero.projectionStatus, 'insufficient_history');

  // Límite desconocido
  const unkLimit = evaluateResourceQuota({ consumed: 10, limit: null });
  assert.equal(unkLimit.trafficLight, 'unconfigured');
  assert.equal(unkLimit.available, null);

  // Consumo desconocido
  const unkConsumed = evaluateResourceQuota({ consumed: null, limit: 512 });
  assert.equal(unkConsumed.trafficLight, 'unknown_consumption');

  // Ilimitado
  const unl = evaluateResourceQuota({ consumed: 40, limit: null, unlimited: true });
  assert.equal(unl.trafficLight, 'no_quota_applicable');

  // Umbrales 60 / 80 / 90 / 100+
  assert.equal(evaluateResourceQuota({ consumed: 65, limit: 100 }).trafficLight, 'attention');
  assert.equal(evaluateResourceQuota({ consumed: 85, limit: 100 }).trafficLight, 'warning');
  assert.equal(evaluateResourceQuota({ consumed: 95, limit: 100 }).trafficLight, 'critical');
  const over = evaluateResourceQuota({ consumed: 120, limit: 100 });
  assert.equal(over.trafficLight, 'exhausted');
  assert.equal(over.exceeded, true);

  // Almacenamiento acumulativo no se proyecta como cuota mensual renovable
  const cum = evaluateResourceQuota({ consumed: 100, limit: 512, quotaType: 'cumulative', daysObserved: 10 });
  assert.equal(cum.projectionStatus, 'cumulative_no_monthly_reset');
  assert.equal(cum.projectedEndOfPeriod, null);

  // Proyección válida con suficiente historial
  const proj = evaluateResourceQuota({ consumed: 150, limit: 1000, quotaType: 'monthly', daysObserved: 5 });
  assert.equal(proj.projectionStatus, 'projected');
  assert.equal(proj.dailyAverage, 30);
  assert.ok(proj.estimatedExhaustionDate);
});

test('ServiceCollectors mide Storage, Correos por finalidad y TikTok OAuth sin PII', () => {
  const sc = new ServiceCollectors();
  sc.recordStorageUpload({ bytes: 2048 });
  sc.recordStorageSignedUrl();
  sc.recordStorageDelete({ bytes: 1024 });
  sc.recordEmailAttempt({ purpose: 'verificacion', status: 'accepted' });
  sc.recordEmailAttempt({ purpose: 'recuperacion', status: 'failed', retries: 2 });
  sc.recordTikTokOAuth({ success: true });
  sc.recordTikTokOAuth({ success: false, errorCode: 'ACCESS_DENIED' });

  const snap = sc.snapshot();
  assert.equal(snap.storage.uploads, 1);
  assert.equal(snap.storage.deletes, 1);
  assert.equal(snap.storage.signedUrlsGenerated, 1);
  assert.equal(snap.storage.knownBytesNet, 1024);
  assert.equal(snap.email.requestsTotal, 2);
  assert.equal(snap.email.accepted, 1);
  assert.equal(snap.email.failed, 1);
  assert.equal(snap.email.retries, 2);
  assert.equal(snap.email.byPurpose.verificacion, 1);
  assert.equal(snap.email.byPurpose.recuperacion, 1);
  assert.equal(snap.tiktok.oauthSuccess, 1);
  assert.equal(snap.tiktok.oauthFailed, 1);
  assert.equal(snap.tiktok.normalizedErrors.ACCESS_DENIED, 1);
});

test('providerAdapters funciona sin conexión externa y maneja fallos de adaptador', async () => {
  const offline = await queryReadOnlyAdapter('brevo');
  assert.equal(offline.supported, true);
  assert.equal(offline.executed, false);
  assert.equal(offline.status, 'external_calls_disabled');

  const failing = await queryReadOnlyAdapter('render', {
    fetchImpl: async () => { throw Object.assign(new Error('timeout'), { code: 'ETIMEDOUT' }); },
  });
  assert.equal(failing.executed, true);
  assert.equal(failing.status, 'adapter_error');
  assert.equal(failing.error, 'ETIMEDOUT');
});

test('validateSafeHttpsUrl y updateProvider rechazan SSRF y secretos', async () => {
  assert.equal(validateSafeHttpsUrl('https://dashboard.render.com/'), 'https://dashboard.render.com/');
  assert.throws(() => validateSafeHttpsUrl('http://dashboard.render.com/'), { status: 400 });
  assert.throws(() => validateSafeHttpsUrl('https://127.0.0.1/admin'), { status: 400 });
  assert.throws(() => validateSafeHttpsUrl('https://user:pass@example.com'), { status: 400 });

  await assert.rejects(() => updateProvider('render', { apiKey: 'secret' }), { status: 400 });
  await assert.rejects(() => updateProvider('render', { connectionString: 'mongodb://...' }), { status: 400 });
});

test('Endpoints /api/admin/infra/providers exigen rol admin y responden sin secretos', async (t) => {
  process.env.JWT_SECRET = 'test-secret-key-at-least-48-characters-long-for-infra-05';
  const User = require('../src/models/users');
  const Sesion = require('../src/models/sesion');
  const origFindById = User.findById;
  const origSesionFindOne = Sesion.findOne;

  let mockUser = { _id: '507f1f77bcf86cd799439011', rol: 'admin', roles: ['admin'], estado: 'activo', credentialVersion: 1, emailVerifiedAt: new Date() };
  User.findById = async () => mockUser;
  Sesion.findOne = async () => ({ _id: '507f1f77bcf86cd799439012', usuarioId: mockUser._id, activeRole: mockUser.rol, credentialVersion: 1, expiresAt: new Date(Date.now() + 60000) });
  t.after(() => {
    User.findById = origFindById;
    Sesion.findOne = origSesionFindOne;
  });

  const app = express();
  app.use(express.json());
  app.use('/api/admin/infra', require('../src/infra/infraRoutes'));
  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => new Promise((r) => server.close(r)));
  const port = server.address().port;
  const token = jwt.sign({ id: mockUser._id, sid: '507f1f77bcf86cd799439012', cv: 1 }, process.env.JWT_SECRET);

  assert.equal((await fetch(`http://127.0.0.1:${port}/api/admin/infra/providers`)).status, 401);

  mockUser = { ...mockUser, rol: 'vendedor', roles: ['vendedor'] };
  assert.equal((await fetch(`http://127.0.0.1:${port}/api/admin/infra/providers`, { headers: { Authorization: `Bearer ${token}` } })).status, 403);

  mockUser = { ...mockUser, rol: 'admin', roles: ['admin'] };
  const res = await fetch(`http://127.0.0.1:${port}/api/admin/infra/providers`, { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(res.status, 200);
  assert.match(res.headers.get('cache-control') || '', /no-store/);
  const body = await res.json();
  assert.equal(body.summary.activeServicesCount, 7);
  const aws = body.providers.find((p) => p.providerId === 'aws');
  assert.equal(aws.isContractedActive, false);

  const badPut = await fetch(`http://127.0.0.1:${port}/api/admin/infra/providers/render`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ apiKey: 'forbidden' }),
  });
  assert.equal(badPut.status, 400);
});
