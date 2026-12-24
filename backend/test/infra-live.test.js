const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const express = require('express');
const jwt = require('jsonwebtoken');

const { LiveCollector } = require('../src/infra/liveCollector');
const { eulerCollector } = require('../src/infra/eulerCollector');
const { liveCollector } = require('../src/infra/liveCollector');

test('Escenarios 1-5: Simulación funcional de 1 y 5 vendedores simultáneos, aislamiento, reconexión, límites y liberación', () => {
  const lc = new LiveCollector();
  const memBefore = Math.round((process.memoryUsage().heapUsed / 1048576) * 100) / 100;

  // Escenario 1 y 2: 5 vendedores independientes con códigos iguales (#A01)
  const sellers = [1, 2, 3, 4, 5].map((i) => ({
    sellerId: `64f1a2b3c4d5e6f7a8b9000${i}`,
    liveId: `64f1a2b3c4d5e6f7a8b9100${i}`,
    businessName: `Tienda ${i}`,
  }));

  for (const s of sellers) {
    lc.onConnectRequested({ ...s, captureMode: 'simulated', providerMode: 'simulated' });
    lc.onConnected({ ...s, catalogProductsCount: 10 });
  }
  assert.equal(lc.snapshot().globalStats.active, 5);
  assert.equal(lc.snapshot().globalStats.peakConcurrency, 5);

  // Intercalar comentarios válidos (auto-confirmados), sin código, agotados y duplicados
  for (let round = 0; round < 3; round++) {
    for (const [idx, s] of sellers.entries()) {
      const ev = lc.onEventReceived({ ...s, type: 'comment', payloadBytes: 24 });
      const startedAt = lc.onEventStartProcessing({ ...s, enqueuedAt: ev.enqueuedAt });
      const outcome = idx === 0 && round === 2 ? 'agotado' : round === 0 ? 'confirmed' : 'general';
      lc.onEventFinished({
        ...s,
        startedAt,
        type: 'comment',
        terminal: 'completed',
        outcome,
        seenCount: round + 1,
        commentsBufferCount: round + 1,
        pendingTasks: 0,
      });
    }
  }

  // Escenario 3: Desconexión y reconexión del vendedor 2 sin afectar a los otros 4
  lc.onDisconnected({ ...sellers[1], reason: 'connection_lost', ended: false });
  assert.equal(lc.snapshot().globalStats.active, 4);
  lc.onConnectRequested({ ...sellers[1], captureMode: 'simulated', providerMode: 'simulated' });
  lc.onConnected({ ...sellers[1], catalogProductsCount: 10 });
  assert.equal(lc.snapshot().globalStats.active, 5);

  // Escenario 4: Duplicado, rechazo por límite y fallo controlado en vendedor 3
  const dupEv = lc.onEventReceived({ ...sellers[2], type: 'comment', payloadBytes: 12 });
  const dupStart = lc.onEventStartProcessing({ ...sellers[2], enqueuedAt: dupEv.enqueuedAt });
  lc.onEventFinished({ ...sellers[2], startedAt: dupStart, type: 'comment', terminal: 'duplicated' });
  lc.onEventRejectedByLimit({ ...sellers[2] });

  const failEv = lc.onEventReceived({ ...sellers[2], type: 'comment', payloadBytes: 12 });
  const failStart = lc.onEventStartProcessing({ ...sellers[2], enqueuedAt: failEv.enqueuedAt });
  lc.onEventFinished({ ...sellers[2], startedAt: failStart, type: 'comment', terminal: 'failed' });

  const midSnap = lc.snapshot();
  // Verificar reconciliación exacta en todas las capturas activas y aislamiento por negocio
  for (const cap of midSnap.captures) {
    assert.equal(cap.events.reconciledOk, true, `Descuadre en ${cap.businessName}`);
  }
  const s1 = midSnap.captures.find((c) => c.businessName === 'Tienda 1');
  const s2 = midSnap.captures.find((c) => c.businessName === 'Tienda 2');
  const s3 = midSnap.captures.find((c) => c.businessName === 'Tienda 3');
  assert.equal(s1.commercial.outOfStock, 1);
  assert.equal(s2.commercial.outOfStock, 0);
  assert.equal(s2.reconnects, 1);
  assert.equal(s3.events.duplicated, 1);
  assert.equal(s3.events.rejectedByLimits, 1);
  assert.equal(s3.events.failed, 1);
  assert.equal(s3.health, 'degraded_processing');

  // Escenario 5: Finalización de las 5 capturas y liberación de contextos activos
  for (const s of sellers) {
    lc.onDisconnected({ ...s, reason: 'ended', ended: true });
  }
  const endSnap = lc.snapshot();
  assert.equal(endSnap.globalStats.active, 0);
  assert.equal(endSnap.globalStats.ended, 5);
  assert.equal(lc.activeCaptures.size, 0);
  assert.equal(endSnap.totalCaptures, 5);

  const memAfter = Math.round((process.memoryUsage().heapUsed / 1048576) * 100) / 100;
  assert.ok(memAfter - memBefore < 15, `Crecimiento inesperado de heap: ${memAfter - memBefore} MB`);
});

test('EulerCollector diferencia llamadas observadas, facturables y estado oficial NO_DISPONIBLE', () => {
  eulerCollector.reset();
  eulerCollector.recordAttempt({ hasSigner: true, isReconnect: false });
  eulerCollector.recordSuccess({ roomId: '99887766', durationMs: 220 });
  eulerCollector.recordAttempt({ hasSigner: true, isReconnect: true });
  eulerCollector.recordError({ code: 'RATE_LIMITED' });

  const snap = eulerCollector.snapshot();
  assert.equal(snap.observedByMio.signRequests, 2);
  assert.equal(snap.observedByMio.reconnections, 1);
  assert.equal(snap.observedByMio.rateLimit429, 1);
  assert.equal(snap.observedByMio.uniqueRoomsCount, 1);
  assert.equal(snap.potentiallyBillableCalls, 2);
  assert.equal(snap.providerConfirmedStatus, 'NO_DISPONIBLE');
  assert.equal(snap.behaviorNotes.commentsTriggerExternalCalls, false);
  eulerCollector.reset();
});

test('Endpoints /api/admin/infra/live protegen acceso, Cache-Control y responden detalle o 404', async (t) => {
  process.env.JWT_SECRET = 'test-secret-key-at-least-48-characters-long-for-infra-04';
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
    liveCollector.reset();
  });

  liveCollector.reset();
  const corrId = liveCollector.onConnectRequested({
    liveId: '64f1a2b3c4d5e6f7a8b99999',
    sellerId: '64f1a2b3c4d5e6f7a8b98888',
    businessName: 'Tienda Demo',
    captureMode: 'simulated',
    providerMode: 'simulated',
  });
  liveCollector.onConnected({ liveId: '64f1a2b3c4d5e6f7a8b99999', sellerId: '64f1a2b3c4d5e6f7a8b98888', catalogProductsCount: 4 });

  const app = express();
  app.use('/api/admin/infra', require('../src/infra/infraRoutes'));
  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => new Promise((r) => server.close(r)));
  const port = server.address().port;
  const token = jwt.sign({ id: mockUser._id, sid: '507f1f77bcf86cd799439012', cv: 1 }, process.env.JWT_SECRET);

  // Sin auth -> 401
  assert.equal((await fetch(`http://127.0.0.1:${port}/api/admin/infra/live`)).status, 401);

  // Vendedor -> 403
  mockUser = { ...mockUser, rol: 'vendedor', roles: ['vendedor'] };
  assert.equal((await fetch(`http://127.0.0.1:${port}/api/admin/infra/live`, { headers: { Authorization: `Bearer ${token}` } })).status, 403);

  // Comprador -> 403
  mockUser = { ...mockUser, rol: 'cliente', roles: ['cliente'] };
  assert.equal((await fetch(`http://127.0.0.1:${port}/api/admin/infra/live`, { headers: { Authorization: `Bearer ${token}` } })).status, 403);

  // Admin -> 200 + no-store + detalle + 404
  mockUser = { ...mockUser, rol: 'admin', roles: ['admin'] };
  const resList = await fetch(`http://127.0.0.1:${port}/api/admin/infra/live`, { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(resList.status, 200);
  assert.match(resList.headers.get('cache-control') || '', /no-store/);
  const listBody = await resList.json();
  assert.equal(listBody.totalCaptures, 1);
  assert.equal(listBody.captures[0].correlationId, corrId);

  const resDetail = await fetch(`http://127.0.0.1:${port}/api/admin/infra/live/${corrId}`, { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(resDetail.status, 200);
  const res404 = await fetch(`http://127.0.0.1:${port}/api/admin/infra/live/inexistente`, { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(res404.status, 404);
});
