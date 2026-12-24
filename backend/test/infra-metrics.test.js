const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const http = require('node:http');
const express = require('express');
const jwt = require('jsonwebtoken');

const { RingBuffer } = require('../src/infra/ringBuffer');
const { LatencyHistogram } = require('../src/infra/histogram');
const { ProcessCollector } = require('../src/infra/processCollector');
const { HttpCollector, normalizeRoute } = require('../src/infra/httpCollector');
const { SocketCollector } = require('../src/infra/socketCollector');
const { MongoCollector } = require('../src/infra/mongoCollector');

test('RingBuffer respeta capacidad máxima sin crecimiento ilimitado', () => {
  const rb = new RingBuffer(3);
  rb.push(1); rb.push(2); rb.push(3); rb.push(4); rb.push(5);
  assert.deepEqual(rb.toArray(), [3, 4, 5]);
  assert.equal(rb.latest(), 5);
  assert.equal(rb.length, 3);
});

test('LatencyHistogram calcula p50, p95, p99, promedio y máximo con precisión', () => {
  const h = new LatencyHistogram(100);
  for (let i = 1; i <= 100; i++) h.record(i);
  const s = h.summary();
  assert.equal(s.count, 100);
  assert.equal(s.p50Ms, 50);
  assert.equal(s.p95Ms, 95);
  assert.equal(s.p99Ms, 99);
  assert.equal(s.maxMs, 100);
  assert.equal(s.avgMs, 50.5);
});

test('ProcessCollector mide memoria/CPU reales y soporta reinicio/desactivación', () => {
  const pc = new ProcessCollector({ maxSamples: 5 });
  const sample = pc.sample();
  assert.ok(sample.rssMb > 0);
  assert.ok(sample.heapUsedMb > 0);
  assert.ok(sample.cpuPercent >= 0);

  const snap = pc.snapshot();
  assert.equal(snap.enabled, true);
  assert.ok(snap.instanceId);
  assert.ok(snap.uptimeSeconds >= 0);

  pc.reset();
  assert.equal(pc.samples.length, 0);

  const prevFlag = process.env.INFRA_METRICS_ENABLED;
  process.env.INFRA_METRICS_ENABLED = 'false';
  try {
    assert.equal(pc.sample(), null);
    assert.equal(pc.snapshot().enabled, false);
  } finally {
    if (prevFlag === undefined) delete process.env.INFRA_METRICS_ENABLED;
    else process.env.INFRA_METRICS_ENABLED = prevFlag;
  }
});

test('HttpCollector normaliza rutas sin PII y separa tráfico comercial vs monitoreo', () => {
  assert.equal(normalizeRoute({ originalUrl: '/api/productos/64f1a2b3c4d5e6f7a8b9c0d1?token=secret&email=a@b.com' }), '/api/productos/:id');

  const hc = new HttpCollector();
  hc.recordScope(hc.commercial, { method: 'GET', route: '/api/productos/:id', status: 200, durationMs: 12, aborted: false, bytesIn: 0, bytesOut: 250 });
  hc.recordScope(hc.commercial, { method: 'POST', route: '/api/pedidos', status: 503, durationMs: 45, aborted: false, bytesIn: 120, bytesOut: 80 });
  hc.recordScope(hc.infraMonitoring, { method: 'GET', route: '/api/admin/infra/runtime', status: 200, durationMs: 4, aborted: false, bytesIn: 0, bytesOut: 500 });

  const snap = hc.snapshot();
  assert.equal(snap.commercial.total, 2);
  assert.equal(snap.commercial.status.s2xx, 1);
  assert.equal(snap.commercial.status.s5xx, 1);
  assert.equal(snap.infraMonitoring.total, 1);
});

test('SocketCollector distingue vendedores únicos de múltiples pestañas (5x1 vs 5x5)', () => {
  const sc = new SocketCollector();
  for (let s = 1; s <= 5; s++) {
    sc.onConnect(`sock-${s}-1`, `seller-${s}`, 'vendedor');
  }
  let snap = sc.snapshot();
  assert.equal(snap.activeConnections, 5);
  assert.equal(snap.uniqueSellers, 5);
  assert.equal(snap.extraTabs, 0);
  assert.equal(snap.buyersConnectedToSocket, 0);

  // Añadir 4 pestañas extra por cada uno de los 5 vendedores (total 25 sockets)
  for (let s = 1; s <= 5; s++) {
    for (let t = 2; t <= 5; t++) {
      sc.onConnect(`sock-${s}-${t}`, `seller-${s}`, 'vendedor');
    }
  }
  snap = sc.snapshot();
  assert.equal(snap.activeConnections, 25);
  assert.equal(snap.uniqueSellers, 5);
  assert.equal(snap.multiConnectionUsers, 5);
  assert.equal(snap.extraTabs, 20);
  assert.equal(snap.peakConnections, 25);

  sc.onDisconnect('sock-1-1', 'transport close');
  assert.equal(sc.snapshot().disconnectReasons['transport close'], 1);
});

test('MongoCollector reporta estado desconectado y eventos de comandos sin fugas', async () => {
  const mc = new MongoCollector();
  const fakeConn = new EventEmitter();
  fakeConn.readyState = 0;
  const fakeClient = new EventEmitter();
  fakeConn.getClient = () => fakeClient;

  mc.observe(fakeConn);
  let snap = await mc.snapshot();
  assert.equal(snap.state, 'disconnected');

  fakeConn.readyState = 1;
  fakeConn.emit('connected');
  fakeClient.emit('commandStarted', { commandName: 'find' });
  fakeClient.emit('commandSucceeded', { commandName: 'find', duration: 8.5 });
  fakeClient.emit('commandStarted', { commandName: 'insert' });
  fakeClient.emit('commandFailed', { commandName: 'abortTransaction', duration: 12 });

  snap = await mc.snapshot();
  assert.equal(snap.state, 'connected');
  assert.equal(snap.observedByMio.reads, 1);
  assert.equal(snap.observedByMio.writes, 1);
  assert.equal(snap.observedByMio.failedTransactions, 1);
});

test('Endpoints /api/admin/infra exigen rol admin, Cache-Control no-store y rechazan otros roles', async (t) => {
  process.env.JWT_SECRET = 'test-secret-key-at-least-48-characters-long-for-infra-03';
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
  app.use('/api/admin/infra', require('../src/infra/infraRoutes'));
  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => new Promise((r) => server.close(r)));
  const port = server.address().port;

  const token = jwt.sign({ id: mockUser._id, sid: '507f1f77bcf86cd799439012', cv: 1 }, process.env.JWT_SECRET);

  // 1. Sin autenticación -> 401
  const r401 = await fetch(`http://127.0.0.1:${port}/api/admin/infra/runtime`);
  assert.equal(r401.status, 401);

  // 2. Vendedor -> 403
  mockUser = { ...mockUser, rol: 'vendedor', roles: ['vendedor'] };
  const rVendedor = await fetch(`http://127.0.0.1:${port}/api/admin/infra/runtime`, { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(rVendedor.status, 403);

  // 3. Comprador -> 403
  mockUser = { ...mockUser, rol: 'cliente', roles: ['cliente'] };
  const rCliente = await fetch(`http://127.0.0.1:${port}/api/admin/infra/runtime`, { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(rCliente.status, 403);

  // 4. Admin -> 200 + no-store
  mockUser = { ...mockUser, rol: 'admin', roles: ['admin'] };
  const rAdmin = await fetch(`http://127.0.0.1:${port}/api/admin/infra/overview?period=today`, { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(rAdmin.status, 200);
  assert.match(rAdmin.headers.get('cache-control') || '', /no-store/);
  const body = await rAdmin.json();
  assert.equal(body.isSynthetic, false);
  assert.ok(body.instanceId);

  // 5. Periodo inválido -> 400
  const r400 = await fetch(`http://127.0.0.1:${port}/api/admin/infra/overview?period=invalid`, { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(r400.status, 400);
});
