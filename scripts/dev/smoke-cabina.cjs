const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { local, root, load, databaseConnection } = require('./config.cjs');
(async () => {
  const config = load(), check = await databaseConnection(); await check.close();
  const health = await fetch('http://127.0.0.1:3007/__dev/health').then(r => r.json());
  assert.equal(health.instanceId, config.instanceId); assert.equal(health.cabinaDemo, true);
  assert.equal(health.flags.LIVE_CAPTURE_MODE, 'simulated'); assert.equal(health.flags.BUYER_TIKTOK_LOGIN_ENABLED, false);
  const access = JSON.parse(fs.readFileSync(path.join(local, 'dev-access.json'), 'utf8'));
  const call = async (url, token, method = 'GET', body) => {
    const r = await fetch('http://127.0.0.1:3007/api' + url, { method, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
    let data; try { data = await r.json(); } catch {} return { status: r.status, data };
  };
  const login = async key => { const a = access.accounts.find(a => a.key === key); const r = await call('/auth/login', null, 'POST', { email: a.email, password: a.password }); assert.equal(r.status, 200); return r.data.token; };
  const token = await login('sellerA'), other = await login('sellerB'), checks = [];
  let liveId, reservationIds;
  try {
    if (process.argv.includes('--verify-restart')) {
      const previous = JSON.parse(fs.readFileSync(path.join(local, 'cabina-smoke-private.json'), 'utf8'));
      const s = await call(`/cabina/${previous.liveId}`, token); assert.equal(s.status, 200);
      assert.equal(s.data.estadoLive, 'finalizado'); assert.equal(s.data.connection.state, 'disconnected');
      for (const id of previous.reservationIds) assert.equal(s.data.solicitudes.find(o => o.solicitudId === id)?.estado, 'confirmada');
      const reportFile = path.join(root, 'docs/integracion/smoke-7.4.json'), report = JSON.parse(fs.readFileSync(reportFile, 'utf8'));
      report.checks.push('reservations_survive_live_end_and_actual_dev_restart'); report.passed = report.checks.length;
      report.restartVerifiedAt = new Date().toISOString(); fs.writeFileSync(reportFile, JSON.stringify(report, null, 2) + '\n'); console.log(JSON.stringify(report)); return;
    }
    let live = (await call('/lives/activo/actual', token)).data;
    if (!live) { const r = await call('/lives', token, 'POST', { nombre: 'Ensayo HTTP 7.4 SIMULADO', estado: 'activo' }); assert.equal(r.status, 201); live = r.data; }
    liveId = live._id;
    const created = [];
    for (const n of [1, 2]) { const r = await call('/productos', token, 'POST', { nombre: `HTTP ficticio ${n}`, precio: n * 100, codigo: `HTTP74-${Date.now().toString(36)}-${n}` }); assert.equal(r.status, 201); created.push(r.data); }
    const endpoint = `/cabina/${liveId}`;
    assert.equal((await call(endpoint)).status, 401); checks.push('unauthenticated_http_rejected');
    assert.equal((await call(endpoint, other)).status, 404); checks.push('seller_isolation_http');
    assert.equal((await call(endpoint + '/config', token, 'PATCH', { productosIds: created.map(p => p._id), destacadoId: created[0]._id })).status, 200); checks.push('configuration_and_featured_product_persisted');
    assert.equal((await call(endpoint + '/connect', token, 'POST', {})).status, 200); checks.push('simulated_provider_connected');
    const emit = (p, username = 'ana.http.demo', id = require('node:crypto').randomUUID()) => call(endpoint + '/simulate', token, 'POST', { id, type: 'comment', username, content: `Mío ${p.codigo}` });
    const id = require('node:crypto').randomUUID(); assert.equal((await emit(created[0], undefined, id)).status, 200); await emit(created[0], undefined, id);
    let s = (await call(endpoint, token)).data; let o = s.solicitudes.find(o => o.productoId === created[0]._id); assert.equal(o.estado, 'pendiente');
    assert.equal(s.solicitudes.filter(o => o.productoId === created[0]._id).length, 1); checks.push('comment_normalized_and_event_deduplicated');
    assert.equal((await call(endpoint + `/requests/${o.solicitudId}`, token, 'POST', { accion: 'confirmar' })).status, 200); checks.push('existing_inventory_reservation_accepted');
    await emit(created[0], 'bea.http.demo'); s = (await call(endpoint, token)).data; assert.equal(s.solicitudes.find(o => o.username === 'bea.http.demo').tipo, 'agotado'); checks.push('second_buyer_cannot_reserve_same_piece');
    await call(endpoint + '/config', token, 'PATCH', { destacadoId: created[1]._id }); await emit(created[1]); s = (await call(endpoint, token)).data; o = s.solicitudes.find(o => o.productoId === created[1]._id);
    assert.equal((await call(endpoint + `/requests/${o.solicitudId}`, token, 'POST', { accion: 'confirmar' })).status, 200); checks.push('original_buyer_second_product_reserved');
    for (const type of ['disconnect', 'reconnect']) assert.equal((await call(endpoint + '/simulate', token, 'POST', { type })).status, 200);
    assert.equal((await call(endpoint, token)).data.connection.retries, 1); checks.push('controlled_provider_reconnect');
    assert.equal((await call(endpoint + '/simulate', token, 'POST', { type: 'end' })).status, 200);
    s = (await call(endpoint, token)).data; reservationIds = s.solicitudes.filter(o => o.estado === 'confirmada').map(o => o.solicitudId);
    assert.equal(reservationIds.length >= 2, true); assert.equal(s.connection.state, 'disconnected'); checks.push('live_end_cleans_provider_and_preserves_reservations');
    fs.writeFileSync(path.join(local, 'cabina-smoke-private.json'), JSON.stringify({ liveId, reservationIds }));
    const report = { measuredAt: new Date().toISOString(), source: 'SIMULATED', mongodb: 'REAL_DEV_REPLICA_SET', http: 'REAL_LOOPBACK', tiktok: 'DISABLED', checks, passed: checks.length, failed: 0 };
    fs.writeFileSync(path.join(root, 'docs/integracion/smoke-7.4.json'), JSON.stringify(report, null, 2) + '\n'); console.log(JSON.stringify(report));
  } finally { await call('/auth/logout', token, 'POST', {}); await call('/auth/logout', other, 'POST', {}); }
})().catch(e => { console.error('Smoke Cabina falló:', e.message); process.exitCode = 1; });
