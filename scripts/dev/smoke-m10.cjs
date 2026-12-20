// Verificaciones HTTP sobre el DEV propietario y sus adaptadores simulados.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { root, local, load, childEnv, databaseConnection } = require('./config.cjs');
const mongoose = require('../../backend/node_modules/mongoose');
const sharp = require('../../backend/node_modules/sharp');
const api = 'http://127.0.0.1:3007';
const report = { at: new Date().toISOString(), result: 'RUNNING', environment: 'OWN_DEV_ONLY',
  mongodb: 'REAL_LOCAL_REPLICA_SET', providers: 'SIMULATED', identityProof: 'LOCAL_AUTH_ONLY',
  browserJourney: false, flows: [], checks: [], notifications: null };
let phase = 'preconditions';

async function run() {
  const config = load(), checked = await databaseConnection(); await checked.close();
  const env = childEnv(config);
  for (const key of Object.keys(process.env)) delete process.env[key];
  Object.assign(process.env, env);
  const health = await fetch(api + '/__dev/health').then(r => r.json());
  assert.equal(health.instanceId, config.instanceId);
  assert.deepEqual(health.providers, { smtp: 'SIMULATED', storage: 'SIMULATED' });
  assert.equal(health.flags.LIVE_CAPTURE_MODE, 'simulated');
  const access = JSON.parse(fs.readFileSync(path.join(local, 'dev-access.json'), 'utf8'));
  const adminAccess = JSON.parse(fs.readFileSync(path.join(local, 'admin-access.json'), 'utf8'));
  assert.equal(adminAccess.instanceId, config.instanceId);
  const tokens = [];
  const request = async (url, token, method = 'GET', body) => {
    const form = body instanceof FormData;
    const response = await fetch(api + '/api' + url, { method,
      headers: { ...(token ? { Authorization: 'Bearer ' + token } : {}),
        ...(!form && body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      ...(body !== undefined ? { body: form ? body : JSON.stringify(body) } : {}) });
    const text = await response.text(); let data; try { data = JSON.parse(text); } catch { data = text; }
    return { status: response.status, data, headers: response.headers };
  };
  const expect = (response, status) => { assert.equal(response.status, status, phase + ': HTTP inesperado'); return response.data; };
  const login = async account => {
    const data = expect(await request('/auth/login', null, 'POST', { email: account.email, password: account.password }), 200);
    assert.equal(typeof data.token, 'string'); tokens.push(data.token); return data.token;
  };
  const account = key => access.accounts.find(a => a.key === key);
  const sellerId = account('sellerA').id;
  const flow = (id, route, screen, text) => {
    assert.ok(fs.readFileSync(path.join(root, 'frontend/src/app/pages', screen), 'utf8').includes(text));
    report.flows.push({ id, result: 'PASSED', url: 'http://127.0.0.1:4207' + route,
      screen: 'frontend/src/app/pages/' + screen, visibleText: text, level: 'HTTP_API_REAL_MONGO_SIMULATED_PROVIDERS' });
    console.log(JSON.stringify({ flow: id, result: 'PASSED' }));
  };
  await mongoose.connect(config.MONGO_URI);
  try {
    phase = 'F1_access_roles';
    const seller = await login(account('sellerA')), buyer = await login(account('buyerA'));
    const other = await login(account('buyerB')), otherSeller = await login(account('sellerB'));
    const admin = await login(adminAccess);
    expect(await request('/productos'), 401);
    for (const token of [buyer, admin]) expect(await request('/productos', token), 403);
    for (const token of [seller, buyer]) expect(await request('/usuarios', token), 403);
    expect(await request('/usuarios', admin), 200);
    assert.equal(expect(await request('/auth/me', buyer), 200).rol, 'cliente');
    assert.equal(expect(await request('/auth/me', seller), 200).rol, 'vendedor');
    report.checks.push('server_roles_and_unauthenticated_rejection');
    flow('F1', '/login', 'login/login.html', 'Iniciar sesión');

    phase = 'F2_inventory';
    const suffix = Date.now().toString(36).toUpperCase();
    const product = expect(await request('/productos', seller, 'POST', {
      codigo: 'C5-' + suffix, nombre: '=M10-C5-' + suffix, categoria: 'M10 verificación', precio: 125 }), 201);
    expect(await request('/productos', seller, 'POST', {
      codigo: product.codigo, nombre: 'Duplicado ficticio C5', precio: 125 }), 409);
    expect(await request('/productos/' + product._id, otherSeller), 404);
    const results = expect(await request('/productos/disponibles?q=' + encodeURIComponent(product.codigo) + '&pagina=1', seller), 200);
    assert.ok(results.articulos.some(p => p._id === product._id));
    expect(await request('/productos/disponibles?pagina=0', seller), 400);
    report.checks.push('inventory_duplicate_ownership_search_pagination');
    flow('F2', '/productos', 'productos/productos.html', 'Catálogo de productos');

    phase = 'F3_live';
    let live = expect(await request('/lives/activo/actual', seller), 200);
    if (live) {
      assert.ok(live.nombre.startsWith('M10-C5 ficticio '), 'No modificar otra jornada activa');
      expect(await request('/lives/' + live._id + '/estado', seller, 'PATCH', { estado: 'finalizado' }), 200);
    }
    live = expect(await request('/lives', seller, 'POST', { nombre: 'M10-C5 ficticio ' + suffix, estado: 'activo' }), 201);
    const base = '/cabina/' + live._id;
    expect(await request(base + '/disconnect', seller, 'POST', {}), 200);
    expect(await request(base + '/config', seller, 'PATCH', { providerMode: 'simulated', productosIds: [product._id],
      destacadoId: product._id, catalogo: 'completo', canales: 'chat_vitrina' }), 200);
    expect(await request(base + '/connect', seller, 'POST', {}), 200);
    expect(await request(base + '/simulate', seller, 'POST', { type: 'comment', username: 'm10.synthetic', content: 'Hola, verificación local' }), 200);
    const catalog = expect(await request('/public/catalogo/' + sellerId), 200);
    assert.ok(catalog.productos.some(p => p._id === product._id));
    assert.equal(JSON.stringify(catalog).includes('compradorId'), false);
    report.checks.push('live_simulated_connection_and_sanitized_publication');
    flow('F3', '/live-activo', 'live-activo/live-activo.html', 'Operación de Live en vivo');

    phase = 'F4_reservation';
    // Vitrina local conserva el origen directo: no inventar asociación al LIVE.
    const reportQuery = '?liveId=directa';
    const metricsPath = '/resumen/indicadores' + reportQuery + '&finDia=' + encodeURIComponent(new Date(Date.now() + 86400000).toISOString());
    const beforeSummary = expect(await request(metricsPath, seller), 200).resumen;
    const reservation = expect(await request('/solicitudes-apartado', buyer, 'POST', { productoId: product._id }), 201);
    expect(await request('/solicitudes-apartado/' + reservation._id, other), 404);
    expect(await request('/solicitudes-apartado/' + reservation._id + '/confirmar', otherSeller, 'PATCH', {}), 404);
    expect(await request('/solicitudes-apartado/' + reservation._id + '/confirmar', seller, 'PATCH', {}), 200);
    expect(await request('/solicitudes-apartado', other, 'POST', { productoId: product._id }), 409);
    const selection = { vendedorId: sellerId, reservaIds: [reservation._id] };
    expect(await request('/carrito/revisar', buyer, 'POST', { ...selection, precio: 1 }), 400);
    assert.equal(expect(await request('/carrito/revisar', buyer, 'POST', selection), 200).totalCentavos, 12500);
    const confirmed = expect(await request('/carrito/confirmar', buyer, 'POST', selection), 200);
    assert.equal(confirmed.pagoGenerado, false);
    assert.equal(expect(await request('/carrito/confirmar', buyer, 'POST', selection), 200).confirmacionId, confirmed.confirmacionId);
    report.checks.push('local_buyer_reservation_ownership_price_and_idempotency');
    flow('F4', '/catalogo/' + sellerId, 'catalogo-publico/catalogo-publico.html', 'Solicitar apartado');

    phase = 'notifications';
    const notices = require('../../backend/src/models/notificacionReserva');
    const notifications = require('../../backend/src/services/notificacionReservaService');
    const requests = require('../../backend/src/models/solicitudApartado');
    assert.equal(await notices.countDocuments({ estado: 'pendiente' }), 0, 'Requiere cola DEV sin pendientes ajenos al ensayo');
    process.env.COMMERCIAL_RESERVATION_EMAIL_ENABLED = 'true';
    await notifications.asegurarIndices();
    const row = await requests.findById(reservation._id).lean();
    for (let i = 0; i < 2; i++) await mongoose.connection.transaction(session => notifications.registrar(row, session));
    assert.equal(await notices.countDocuments({ reservaId: row._id }), 1);
    let sent = 0;
    const worker = notifications.crearProcesador({ enviar: async email => {
      assert.ok(email.endsWith('@mio-dev.invalid')); sent++; return { simulated: true };
    } });
    assert.equal(await worker.procesarUno(), true);
    assert.equal((await notices.findOne({ reservaId: row._id })).estado, 'simulado');
    assert.equal(await worker.procesarUno(), false);
    assert.equal(sent, 1);
    delete process.env.COMMERCIAL_RESERVATION_EMAIL_ENABLED;
    report.notifications = { result: 'PASSED', producer: 'EXISTING_SERVICE_WITH_REAL_DEV_TRANSACTION',
      worker: 'SIMULATED_SEND_CALLBACK', sent: 1, duplicateSuppressed: true, realDelivery: false };

    phase = 'F5_private_files_delivery';
    const image = await sharp({ create: { width: 24, height: 24, channels: 3, background: '#156b53' } }).png().toBuffer();
    const upload = async (token, bytes) => {
      const form = new FormData(); form.append('archivo', new Blob([bytes], { type: 'image/png' }), 'fixture.png');
      return request('/solicitudes-apartado/' + reservation._id + '/comprobantes', token, 'POST', form);
    };
    expect(await upload(other, image), 404);
    expect(await upload(buyer, Buffer.from('not-an-image')), 400);
    const receipt = expect(await upload(buyer, image), 201);
    assert.equal(JSON.stringify(receipt).includes('clavePrivada'), false);
    const receiptBase = '/solicitudes-apartado/' + reservation._id + '/comprobantes/' + receipt._id;
    expect(await request(receiptBase + '/acceso'), 401);
    expect(await request(receiptBase + '/acceso', other), 404);
    expect(await request(receiptBase + '/acceso', otherSeller), 404);
    const grant = expect(await request(receiptBase + '/acceso', buyer), 200);
    assert.equal(grant.duraSegundos, 60);
    assert.equal(new URL(grant.url).origin, api);
    const downloaded = await fetch(grant.url); assert.equal(downloaded.status, 200);
    assert.equal(downloaded.headers.get('cache-control'), 'no-store');
    assert.equal((await sharp(Buffer.from(await downloaded.arrayBuffer())).metadata()).format, 'webp');
    console.log(JSON.stringify({ phase: 'F5_expiration', state: 'WAITING_REAL_60_SECONDS' }));
    await new Promise(resolve => setTimeout(resolve, 61000));
    assert.equal((await fetch(grant.url)).status, 404);
    const renewed = expect(await request(receiptBase + '/acceso', buyer), 200);
    assert.notEqual(renewed.url, grant.url); assert.equal((await fetch(renewed.url)).status, 200);
    expect(await request(receiptBase + '/aprobar', seller, 'PATCH', {}), 200);
    expect(await request(receiptBase + '/aprobar', seller, 'PATCH', {}), 200);
    const paid = expect(await request('/solicitudes-apartado/' + reservation._id, buyer), 200);
    assert.equal(paid.estado, 'pagada');
    const orders = require('../../backend/src/models/pedidos');
    assert.equal(await orders.countDocuments({ reservaSolicitudId: reservation._id }), 1);
    const orderId = String((await orders.findOne({ reservaSolicitudId: reservation._id, vendedorId: sellerId }))._id);
    expect(await request('/pedidos/' + orderId + '/entrega', seller, 'PATCH', {
      planEntrega: { tipo: 'local', lugar: 'Local ficticio M10-C5' } }), 200);
    expect(await request('/pedidos/' + orderId + '/entrega', seller, 'PATCH', { estadoEntrega: 'entregado' }), 200);
    const order = expect(await request('/pedidos/' + orderId, seller), 200);
    assert.equal(order.estadoPago, 'pagado'); assert.equal(order.estadoEntrega, 'entregado');
    report.checks.push('real_image_validation_private_owner_expiration_renewal_idempotent_approval_delivery');
    flow('F5', '/pedidos', 'pedidos/pedidos.html', 'Pedidos y apartados');

    phase = 'F6_reports';
    const metrics = expect(await request(metricsPath, seller), 200);
    assert.equal(metrics.resumen.totalPedidos, beforeSummary.totalPedidos + 1);
    assert.equal(metrics.resumen.totalVendido, beforeSummary.totalVendido + 125);
    assert.equal(metrics.resumen.totalPagado, beforeSummary.totalPagado + 125);
    assert.equal(metrics.resumen.matrizOperativa.cerrados.pedidos, beforeSummary.matrizOperativa.cerrados.pedidos + 1);
    expect(await request('/resumen/exportar' + reportQuery, buyer), 403);
    expect(await request('/resumen/exportar?liveId=' + live._id, otherSeller), 404);
    const otherCsv = expect(await request('/resumen/exportar' + reportQuery, otherSeller), 200);
    assert.equal(otherCsv.includes(product.nombre), false);
    const csv = await request('/resumen/exportar' + reportQuery, seller); expect(csv, 200);
    assert.ok(csv.headers.get('content-type').startsWith('text/csv'));
    assert.ok(csv.data.includes('\t=M10-C5-')); assert.equal(csv.data.includes('@mio-dev.invalid'), false);
    report.checks.push('metrics_and_csv_reconciled_scoped_and_formula_neutralized');
    flow('F6', '/resumen', 'resumen/resumen.html', 'Resumen de ventas, pagos y entregas');
    expect(await request(base + '/disconnect', seller, 'POST', {}), 200);
    expect(await request('/lives/' + live._id + '/estado', seller, 'PATCH', { estado: 'finalizado' }), 200);
    report.result = 'PASSED';
    return report;
  } finally {
    for (const token of tokens) {
      try { expect(await request('/auth/logout', token, 'POST', {}), 200);
        expect(await request('/auth/me', token), 401); } catch { report.logoutFailure = true; }
    }
    await mongoose.disconnect();
    if (report.logoutFailure) { report.result = 'FAILED'; throw new Error('Logout no acreditado'); }
  }
}

if (require.main === module) {
  if (process.argv.length !== 2) throw new Error('El smoke M10 no acepta argumentos');
  run().catch(error => {
    report.result = 'FAILED'; report.failedPhase = phase;
    fs.writeFileSync(path.join(local, 'm10-c5-error.json'), JSON.stringify({ phase, code: error.code,
      message: error.message, stack: error.stack }, null, 2));
    process.exitCode = 1;
  }).finally(() => {
    report.finishedAt = new Date().toISOString();
    fs.writeFileSync(path.join(root, 'docs/integracion/m10-c5-flujos.json'), JSON.stringify(report, null, 2) + '\n');
    console.log(JSON.stringify(report));
  });
}
module.exports = { run };
