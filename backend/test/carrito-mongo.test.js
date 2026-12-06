const { test } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { randomUUID } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const jwt = require('jsonwebtoken');
const User = require('../src/models/users');
const Sender = require('../src/models/emisorExterno');
const Owner = require('../src/models/titularEmisor');
const Identity = require('../src/models/identidadExterna');
const IdentityAudit = require('../src/models/auditoriaIdentidad');
const Audit = require('../src/models/auditoriaComercial');
const Solicitud = require('../src/models/solicitudApartado');
const Confirmation = require('../src/models/confirmacionCompra');
const Producto = require('../src/models/productos');
const Pedido = require('../src/models/pedidos');
const Cliente = require('../src/models/clientes');
const Perfil = require('../src/models/perfilVendedor');
const Live = require('../src/models/lives');
const Sesion = require('../src/models/sesion');
const Comprobante = require('../src/models/comprobante');
const inventory = require('../src/services/inventarioService');
const requests = require('../src/services/solicitudApartadoService');
const orders = require('../src/services/pedidoService');
const expiration = require('../src/services/expiracionReservasService');
const cart = require('../src/services/carritoService').createCarritoService();
const capture = require('../src/services/solicitudOrigenService').createSolicitudOrigenService({ enabled: () => true });
// Infraestructura privada del runner: no se registra en Express ni en DEV.
const identity = require('../src/services/externalIdentityService').createIdentityService({ enabled: () => true,
  verifyLoginAssertion: async assertion => assertion, verifySenderLink: async assertion => assertion });
const proof = method => ({ method, reference: randomUUID(), verifiedAt: new Date() });
const uri = process.env.MIO_MONGO_PRUEBAS_URI;

test('Carrito 7.3: Mongo real, identidad y canales exclusivamente SIMULADOS', { skip: !uri }, async t => {
  assert.match(uri, /^mongodb:\/\/127\.0\.0\.1:27182\/mio_pruebas_[a-z0-9_]+\?replicaSet=mioPruebas$/);
  const testUri = uri.replace('?replicaSet', '_carrito73?replicaSet');
  await mongoose.connect(testUri, { autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 8000 });
  t.after(() => mongoose.disconnect());
  process.env.NODE_ENV = 'test'; process.env.RESERVAS_PRUEBA_HABILITADAS = 'true';
  process.env.BUYER_CART_ENABLED = 'true'; process.env.JWT_SECRET = 'fixture-carrito-73-only';
  process.env.LIVE_PURCHASE_DETECTION_ENABLED = 'true'; process.env.LIVE_CAPTURE_MODE = 'simulated';
  await Solicitud.createCollection();
  await Solicitud.collection.createIndex({ compradorId: 1, productoId: 1 }, { name: 'solicitud_pendiente_unica', unique: true,
    partialFilterExpression: { estado: 'pendiente' } });
  const historical = { compradorId: new mongoose.Types.ObjectId(), productoId: new mongoose.Types.ObjectId(), vendedorId: new mongoose.Types.ObjectId(),
    compradorNombre: 'Historico fixture', productoNombre: 'Pieza historica', tiendaNombre: 'Tienda fixture', estado: 'pendiente', precioRegistrado: 20 };
  const inserted = await Solicitud.collection.insertOne(historical);
  await t.test('indices para emisores sustituyen null compartido sin modificar documentos historicos', async () => {
    const before = await Solicitud.collection.findOne({ _id: inserted.insertedId });
    const prepare = require('../src/services/reservationIndexes').prepareReservationIndexes;
    assert.equal((await prepare(mongoose.connection.db)).legacyIndexesReplaced, 1);
    assert.equal((await prepare(mongoose.connection.db)).legacyIndexesReplaced, 0);
    assert.deepEqual(await Solicitud.collection.findOne({ _id: inserted.insertedId }), before);
    await assert.rejects(Solicitud.collection.insertOne({ ...historical, _id: new mongoose.Types.ObjectId() }), { code: 11000 });
  });
  for (const model of [User, Sender, Owner, Identity, IdentityAudit, Audit, Solicitud, Confirmation, Producto, Pedido, Cliente, Perfil, Live, Sesion, Comprobante]) {
    await model.createCollection(); await model.createIndexes();
  }
  const [seller, other, buyer, impostor] = await User.create(['vendedor', 'vendedor', 'cliente', 'cliente'].map((rol, i) => ({
    nombre: `Fixture carrito ${i}`, email: `cart-${i}@example.invalid`, password: 'hash-fixture-sin-acceso-local', rol,
  })));
  process.env.RESERVAS_PRUEBA_VENDEDORES = [seller.id, other.id].join(',');
  await Perfil.create([{ vendedorId: seller._id, nombrePublico: 'Tienda demo 7.3', activo: true, plazoReservaDias: 3 },
    { vendedorId: other._id, nombrePublico: 'Otra tienda fixture', activo: true, plazoReservaDias: 7 }]);
  const contact = await Cliente.create({ vendedorId: seller._id, usuarioId: buyer._id, nombre: buyer.nombre });
  let seq = 0;
  const piece = (owner = seller, price = 100) => Producto.create({ vendedorId: owner._id, nombre: 'Producto ficticio', codigo: `CAR-${++seq}`, precio: price });
  const regular = async (p, who = buyer, owner = seller) => {
    const r = await requests.crear({ productoId: p.id }, who); await requests.resolver(String(r._id), 'confirmar', owner); return r;
  };
  const choose = (rs, owner = seller) => ({ vendedorId: owner.id, reservaIds: rs.map(r => String(r._id)) });
  const sender = (owner, live, externalId = randomUUID()) => identity.observePurchaseSender({ plataforma: 'tiktok', namespace: 'webcast-fixture',
    externalId, usernameObserved: 'comprador_sin_registro', ...(live ? { liveId: live._id } : {}) }, owner._id);
  async function link(s, owner, user, externalId) {
    await identity.linkSender(s._id, owner._id, { senderId: s._id, vendedorId: owner._id, usuarioId: user._id,
      plataforma: 'tiktok', namespace: 'webcast-fixture', externalId, evidence: proof('verified_challenge') });
  }
  const from = (s, p, live, eventoId = randomUUID(), owner = seller) => capture.crear({ emisorId: s.id, productoId: p.id,
    canalOrigen: live ? 'live' : 'manual', ...(live ? { liveId: live.id } : {}), eventoId }, owner);
  let externalBuyer, tokenExternal, demoRows, demoSender, demoLive, externalSubject;
  let demoComplete = false, httpComplete = false, restartComplete = false;
  await t.test('DEMO: reservar sin cuenta, dos LIVE, vincular en privado, confirmar juntas y finalizar LIVE', async () => {
    const initialUsers = await User.countDocuments();
    const live1 = await Live.create({ vendedorId: seller._id, nombre: 'LIVE ficticio uno', estado: 'activo' });
    const first = await piece(seller, 350), second = await piece(seller, 650);
    externalSubject = randomUUID();
    const s1 = await sender(seller, live1, externalSubject);
    const r1 = await from(s1, first, live1);
    await requests.resolver(String(r1._id), 'confirmar', seller);
    assert.equal(await User.countDocuments(), initialUsers);
    assert.equal((await Solicitud.collection.findOne({ _id: r1._id })).compradorId, undefined);
    assert.equal((await inventory.consultar(first._id, seller._id)).unidadesDisponibles, 0);
    assert.equal((await cart.consultar(buyer)).vendedores.length, 0);
    await Live.updateOne({ _id: live1._id }, { $set: { estado: 'finalizado' } });
    const live2 = await Live.create({ vendedorId: seller._id, nombre: 'LIVE ficticio dos', estado: 'activo' });
    const s2 = await sender(seller, live2, externalSubject);
    const r2 = await from(s2, second, live2);
    await requests.resolver(String(r2._id), 'confirmar', seller);
    const auth = await identity.authenticate({ proveedor: 'tiktok', namespace: 'private-fixture-app', openId: randomUUID(),
      username: 'comprador_sin_registro', evidence: proof('provider_verified') });
    externalBuyer = await User.findById(auth._id); tokenExternal = auth.token;
    assert.equal(externalBuyer.email, undefined);
    assert.equal((await cart.consultar(externalBuyer)).vendedores.length, 0);
    await link(s1, seller, externalBuyer, externalSubject); await link(s2, seller, externalBuyer, externalSubject);
    const view = await cart.consultar(externalBuyer);
    assert.equal(view.vendedores.length, 1); assert.equal(view.vendedores[0].reservas.length, 2);
    assert.equal(view.vendedores[0].totalActivoCentavos, 100000);
    const before = await Producto.find({ _id: { $in: [first._id, second._id] } }).sort({ _id: 1 }).lean();
    demoRows = [r1, r2];
    const confirmation = await cart.confirmar(choose(demoRows), externalBuyer);
    assert.equal(confirmation.totalCentavos, 100000); assert.equal(confirmation.pagoGenerado, false);
    assert.equal(await Pedido.countDocuments({ productoId: { $in: [first._id, second._id] } }), 0);
    assert.deepEqual(await Producto.find({ _id: { $in: [first._id, second._id] } }).sort({ _id: 1 }).lean(), before);
    const reserved = await Solicitud.find({ _id: { $in: demoRows.map(r => r._id) } }).lean();
    assert.ok(reserved.every(r => r.estado === 'confirmada' && r.venceEn && r.compradorConfirmadoEn));
    await Live.updateOne({ _id: live2._id }, { $set: { estado: 'finalizado' } });
    assert.equal((await cart.consultar(externalBuyer)).vendedores[0].reservas.length, 2);
    demoSender = s2; demoLive = live2;
    demoComplete = true;
  });
  await t.test('comprador registrado agrupa por vendedor y conserva plazos 3/7 sin mezclar tiendas', async () => {
    const a = await regular(await piece()); const b = await regular(await piece(other), buyer, other);
    const view = await cart.consultar(buyer); assert.equal(view.vendedores.length, 2);
    assert.equal((await Solicitud.findById(a._id)).plazoReservaDias, 3);
    assert.equal((await Solicitud.findById(b._id)).plazoReservaDias, 7);
    await assert.rejects(cart.confirmar(choose([a, b]), buyer), { status: 404 });
  });
  await t.test('confirmacion conjunta repetida y concurrente no crea pedidos ni otro grupo', async () => {
    const results = await Promise.all([cart.confirmar(choose(demoRows), externalBuyer), cart.confirmar(choose([...demoRows].reverse()), externalBuyer)]);
    assert.equal(String(results[0].confirmacionId), String(results[1].confirmacionId));
    assert.equal(await Confirmation.countDocuments({ compradorId: externalBuyer._id }), 1);
    assert.equal(await Audit.countDocuments({ tipo: 'confirmacion_comprador', actorId: externalBuyer._id }), 1);
  });
  await t.test('dos confirmaciones iniciales simultaneas y selecciones superpuestas no duplican grupos', async () => {
    const a = await regular(await piece()), b = await regular(await piece());
    const concurrent = await Promise.all([cart.confirmar(choose([a, b]), buyer), cart.confirmar(choose([b, a]), buyer)]);
    assert.equal(String(concurrent[0].confirmacionId), String(concurrent[1].confirmacionId));
    const x = await regular(await piece()), y = await regular(await piece()), z = await regular(await piece());
    const before = await Confirmation.countDocuments();
    const results = await Promise.allSettled([cart.confirmar(choose([x, y]), buyer), cart.confirmar(choose([y, z]), buyer)]);
    assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
    assert.equal(await Confirmation.countDocuments(), before + 1);
    assert.equal(await Solicitud.countDocuments({ _id: { $in: [x._id, y._id, z._id] }, confirmacionCompraId: null }), 1);
  });
  await t.test('solicitud pendiente se distingue de reserva y no entra en totales ni confirmacion', async () => {
    const p = await piece(), r = await requests.crear({ productoId: p.id }, buyer);
    const group = (await cart.consultar(buyer)).vendedores.find(g => String(g.vendedorId) === seller.id);
    assert.ok(group.solicitudesPendientes.some(s => String(s.solicitudId) === String(r._id) && s.reservada === false));
    assert.ok(!group.reservas.some(s => String(s.reservaId) === String(r._id)));
    await assert.rejects(cart.confirmar(choose([r]), buyer), { status: 409 });
    assert.equal((await inventory.consultar(p._id, seller._id)).unidadesDisponibles, 1);
  });
  await t.test('titularidad no se obtiene por username, folio, cuenta destino o IDs ajenos', async () => {
    assert.equal((await cart.consultar(impostor)).vendedores.length, 0);
    await assert.rejects(cart.confirmar(choose(demoRows), impostor), { status: 404 });
    await assert.rejects(requests.obtener(String(demoRows[0]._id), impostor), { status: 404 });
    await assert.rejects(requests.obtener(String(demoRows[0]._id), other), { status: 404 });
    await assert.rejects(cart.confirmar({ ...choose(demoRows), compradorId: externalBuyer.id }, impostor), { status: 400 });
    await assert.rejects(cart.confirmar({ vendedorId: seller.id, reservaIds: [{ $ne: null }] }, externalBuyer), { status: 400 });
  });
  await t.test('cambios de username no afectan reservas y revocacion del contexto bloquea su acceso', async () => {
    await Sender.updateOne({ _id: demoSender._id }, { $set: { usernameObserved: 'nombre_cambiado' } });
    assert.equal((await cart.consultar(externalBuyer)).vendedores[0].reservas.length, 2);
    await identity.revokeSender(demoSender._id, seller._id);
    assert.equal((await cart.consultar(externalBuyer)).vendedores[0].reservas.length, 1);
    await assert.rejects(cart.confirmar(choose(demoRows), externalBuyer), { status: 404 });
    await link(demoSender, seller, externalBuyer, externalSubject);
  });
  await t.test('captura no publica: flags apagados y permisos/campos falsificados se rechazan', async () => {
    const p = await piece(), s = await sender(seller);
    const data = { emisorId: s.id, productoId: p.id, canalOrigen: 'manual' };
    process.env.LIVE_PURCHASE_DETECTION_ENABLED = 'false';
    await assert.rejects(require('../src/services/solicitudOrigenService').createSolicitudOrigenService().crear(data, seller), { status: 503 });
    await assert.rejects(requests.resolver(String(demoRows[0]._id), 'confirmar', seller), { status: 503 });
    process.env.LIVE_PURCHASE_DETECTION_ENABLED = 'true';
    await assert.rejects(capture.crear(data, buyer), { status: 403 });
    await assert.rejects(capture.crear({ ...data, precio: 0 }, seller), { status: 400 });
    await assert.rejects(capture.crear(data, other), { status: 404 });
    process.env.BUYER_CART_ENABLED = 'false';
    await assert.rejects(cart.consultar(externalBuyer), { status: 503 });
    await assert.rejects(requests.obtener(String(demoRows[0]._id), externalBuyer), { status: 404 });
    process.env.BUYER_CART_ENABLED = 'true';
  });
  await t.test('evento duplicado es idempotente y su reutilizacion contradictoria falla', async () => {
    const p = await piece(), q = await piece(), s = await sender(seller), event = randomUUID();
    const a = await from(s, p, null, event), b = await from(s, p, null, event);
    assert.equal(String(a._id), String(b._id));
    await assert.rejects(from(s, q, null, event), { status: 409 });
    await assert.rejects(from(s, p, null), { status: 409 });
    assert.equal(await Solicitud.countDocuments({ productoId: p._id }), 1);
  });
  await t.test('rechazo externo conserva historial y deduplicacion de evento', async () => {
    const p = await piece(), s = await sender(seller), event = randomUUID();
    const r = await from(s, p, null, event);
    await requests.resolver(String(r._id), 'rechazar', seller);
    assert.equal((await Solicitud.findById(r._id)).estado, 'rechazada');
    const again = await from(s, p, null, event); assert.equal(again.estado, 'rechazada');
    assert.equal(await Solicitud.countDocuments({ productoId: p._id }), 1);
  });
  await t.test('emisores distintos pueden solicitar la misma pieza; solo una aceptacion gana', async () => {
    const p = await piece(), s1 = await sender(seller), s2 = await sender(seller);
    const a = await from(s1, p), b = await from(s2, p);
    const outcomes = await Promise.allSettled([requests.resolver(String(a._id), 'confirmar', seller), requests.resolver(String(b._id), 'confirmar', seller)]);
    assert.equal(outcomes.filter(r => r.status === 'fulfilled').length, 1);
    assert.equal(await Solicitud.countDocuments({ productoId: p._id, estado: 'confirmada' }), 1);
  });
  await t.test('competencia manual/externa mantiene una sola asignacion', async () => {
    const p = await piece(), s = await sender(seller), r = await from(s, p);
    const outcomes = await Promise.allSettled([
      requests.resolver(String(r._id), 'confirmar', seller),
      orders.crearPedido({ clienteId: contact.id, productoId: p.id, precio: 100 }, seller._id),
    ]);
    assert.equal(outcomes.filter(r => r.status === 'fulfilled').length, 1);
    assert.equal(await Pedido.countDocuments({ productoId: p._id, canceladoEn: null }) +
      await Solicitud.countDocuments({ productoId: p._id, estado: 'confirmada' }), 1);
  });
  await t.test('precios y cantidades son del backend; precio reservado sobrevive cambios de ficha', async () => {
    const p = await piece(seller, 12.34), r = await regular(p);
    await Producto.updateOne({ _id: p._id }, { $set: { precio: 999 } }); // Fixture de cambio ajeno al snapshot reservado.
    await assert.rejects(cart.confirmar({ ...choose([r]), precio: 0, cantidad: 999 }, buyer), { status: 400 });
    const group = await cart.confirmar(choose([r]), buyer); assert.equal(group.totalCentavos, 1234);
    assert.equal(group.lineas[0].cantidad, 1);
    await assert.rejects(cart.confirmar({ vendedorId: seller.id, reservaIds: [String(r._id), String(r._id)] }, buyer), { status: 400 });
  });
  await t.test('confirmar no retira vencimiento; reserva vencida sale del total activo', async () => {
    const p = await piece(), r = await regular(p); await cart.confirmar(choose([r]), buyer);
    await Solicitud.updateOne({ _id: r._id }, { $set: { venceEn: new Date(Date.now() - 1000) } });
    const view = await cart.consultar(buyer);
    assert.ok(!view.vendedores.flatMap(v => v.reservas).some(x => String(x.reservaId) === String(r._id)));
    assert.equal((await Solicitud.findById(r._id)).estado, 'expirada');
    assert.equal((await inventory.consultar(p._id, seller._id)).unidadesDisponibles, 1);
    assert.equal((await expiration.procesar({ productoId: p._id })).liberadas, 0);
    const next = await regular(await piece());
    await assert.rejects(cart.confirmar(choose([r, next]), buyer), { status: 409 });
  });
  await t.test('cancelacion parcial/total es atomica y repetible sin doble liberacion', async () => {
    const p = await piece(), q = await piece(), a = await regular(p), b = await regular(q);
    await cart.confirmar(choose([a, b]), buyer);
    assert.equal((await cart.cancelar(choose([a]), buyer)).canceladas, 1);
    assert.equal((await cart.cancelar(choose([a]), buyer)).canceladas, 0);
    assert.equal((await inventory.consultar(q._id, seller._id)).unidadesDisponibles, 0);
    assert.equal((await cart.cancelar(choose([a, b]), buyer)).canceladas, 1);
    assert.equal((await inventory.consultar(p._id, seller._id)).unidadesDisponibles, 1);
    assert.equal((await inventory.consultar(q._id, seller._id)).unidadesDisponibles, 1);
    assert.equal((await Solicitud.findById(a._id)).estado, 'cancelada');
  });
  await t.test('fallo de auditoria revierte confirmacion agrupada completa', async () => {
    const a = await regular(await piece()), b = await regular(await piece());
    const count = await Confirmation.countDocuments();
    const mock = t.mock.method(Audit, 'create', async () => { throw new Error('auditoria fixture no disponible'); });
    await assert.rejects(cart.confirmar(choose([a, b]), buyer), /auditoria fixture/); mock.mock.restore();
    assert.equal(await Confirmation.countDocuments(), count);
    for (const r of [a, b]) assert.equal((await Solicitud.findById(r._id)).confirmacionCompraId, undefined);
  });
  await t.test('fallo en segunda liberacion revierte cancelacion y primera pieza', async () => {
    const p = await piece(), q = await piece(), a = await regular(p), b = await regular(q);
    const original = inventory.liberarSolicitud.bind(inventory); let calls = 0;
    const mock = t.mock.method(inventory, 'liberarSolicitud', (...args) => { if (++calls === 2) throw new Error('segunda liberacion fixture'); return original(...args); });
    await assert.rejects(cart.cancelar(choose([a, b]), buyer), /segunda liberacion/); mock.mock.restore();
    for (const [r, product] of [[a, p], [b, q]]) {
      assert.equal((await Solicitud.findById(r._id)).estado, 'confirmada');
      assert.equal((await inventory.consultar(product._id, seller._id)).unidadesDisponibles, 0);
    }
  });
  await t.test('comprobante pendiente conserva bloqueo y no admite cancelar ni reconfirmar', async () => {
    const p = await piece(), r = await regular(p);
    await Solicitud.updateOne({ _id: r._id }, { $set: { estado: 'comprobante_en_revision', comprobanteRecibidoEn: new Date(), venceEn: new Date(0) } });
    await assert.rejects(cart.cancelar(choose([r]), buyer), { status: 409 });
    await assert.rejects(cart.confirmar(choose([r]), buyer), { status: 409 });
    assert.equal((await inventory.consultar(p._id, seller._id)).unidadesDisponibles, 0);
  });
  await t.test('comprobante por pieza de comprador externo usa identidad verificada, un cliente y un pedido pagado', async () => {
    const subject = randomUUID(), s = await sender(seller, null, subject), p = await piece(seller, 175);
    const r = await from(s, p); await requests.resolver(String(r._id), 'confirmar', seller);
    await link(s, seller, externalBuyer, subject);
    const group = await cart.confirmar(choose([r]), externalBuyer);
    const storage = require('../src/services/comprobanteStorage');
    const configured = t.mock.method(storage, 'configurado', () => true);
    const upload = t.mock.method(storage, 'subir', async () => {});
    const image = await require('sharp')({ create: { width: 16, height: 16, channels: 3, background: '#339966' } }).png().toBuffer();
    const service = require('../src/services/comprobanteService');
    const reports = require('../src/services/resumenService');
    const before = (await reports.obtenerResumenPorLive('todos', seller._id));
    await assert.rejects(service.verificarCarga(String(r._id), impostor), { status: 404 });
    const proof = await service.subir(String(r._id), externalBuyer, { buffer: image, size: image.length, mimetype: 'image/png' });
    await service.revisar(String(r._id), String(proof._id), seller, 'aprobar');
    await service.revisar(String(r._id), String(proof._id), seller, 'aprobar');
    const order = await Pedido.findOne({ reservaSolicitudId: r._id });
    assert.equal(order.estadoPago, 'pagado'); assert.equal(order.estadoEntrega, 'pendiente');
    assert.equal(String(order.confirmacionCompraId), String(group.confirmacionId));
    assert.equal(await Pedido.countDocuments({ reservaSolicitudId: r._id }), 1);
    const after = (await reports.obtenerResumenPorLive('todos', seller._id));
    assert.equal(after.totalPagado - before.totalPagado, 175);
    assert.equal(String((await Cliente.findById(order.clienteId)).usuarioId), externalBuyer.id);
    assert.equal((await inventory.consultar(p._id, seller._id)).disponibilidad, 'vendida');
    await assert.rejects(cart.cancelar(choose([r]), externalBuyer), { status: 409 });
    configured.mock.restore(); upload.mock.restore();
  });
  await t.test('revocacion concurrente no deja recuperar reservas ni confirmar bajo otra titularidad', async () => {
    const subject = randomUUID(), s = await sender(seller, null, subject), p = await piece();
    const r = await from(s, p); await requests.resolver(String(r._id), 'confirmar', seller);
    await link(s, seller, externalBuyer, subject);
    const results = await Promise.allSettled([cart.confirmar(choose([r]), externalBuyer), identity.revokeSender(s._id, seller._id)]);
    assert.equal(results[1].status, 'fulfilled');
    if (results[0].status === 'rejected') assert.ok([404, 409].includes(results[0].reason.status));
    const rows = (await cart.consultar(externalBuyer)).vendedores.flatMap(g => g.reservas);
    assert.ok(!rows.some(x => String(x.reservaId) === String(r._id)));
    await assert.rejects(cart.confirmar(choose([r]), externalBuyer), { status: 404 });
    assert.equal(await Pedido.countDocuments({ productoId: p._id }), 0);
  });
  const app = require('../src/expressApp');
  const server = app.listen(0, '127.0.0.1'); await new Promise(resolve => server.once('listening', resolve));
  t.after(() => { server.closeAllConnections(); server.close(); });
  const base = `http://127.0.0.1:${server.address().port}`;
  async function bearer(user) { const session = await Sesion.create({ usuarioId: user._id, expiresAt: new Date(Date.now() + 600000) }); return jwt.sign({ id: user.id, sid: session.id }, process.env.JWT_SECRET); }
  const buyerToken = await bearer(buyer), sellerToken = await bearer(seller), impostorToken = await bearer(impostor);
  await t.test('HTTP real: sesion, roles, flags, datos privados y manipulación de propietario', async () => {
    assert.equal((await fetch(base + '/api/carrito')).status, 401);
    assert.equal((await fetch(base + '/api/carrito', { headers: { Authorization: `Bearer ${sellerToken}` } })).status, 403);
    const response = await fetch(base + '/api/carrito?username=comprador_sin_registro&compradorId=' + externalBuyer.id,
      { headers: { Authorization: `Bearer ${impostorToken}` } });
    assert.equal(response.status, 200); assert.equal((await response.json()).vendedores.length, 0);
    const external = await fetch(base + '/api/carrito', { headers: { Authorization: `Bearer ${tokenExternal}` } });
    assert.equal(external.status, 200); assert.equal(external.headers.get('cache-control'), 'no-store');
    const text = JSON.stringify(await external.json());
    assert.equal(text.includes(externalSubject), false); assert.equal(text.includes('emisorSubjectKey'), false);
    const unauthorized = await fetch(base + '/api/carrito/confirmar', { method: 'POST',
      headers: { Authorization: `Bearer ${buyerToken}`, 'Content-Type': 'application/json' }, body: JSON.stringify(choose(demoRows)) });
    assert.equal(unauthorized.status, 404);
    const p = await piece(), q = await piece(), a = await regular(p), b = await regular(q);
    const post = (route, data) => fetch(base + '/api/carrito/' + route, { method: 'POST',
      headers: { Authorization: `Bearer ${buyerToken}`, 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    const first = await post('confirmar', choose([a, b])); assert.equal(first.status, 200);
    const initial = await first.json();
    const again = await post('confirmar', choose([b, a])); assert.equal(again.status, 200);
    assert.equal(String((await again.json()).confirmacionId), String(initial.confirmacionId));
    assert.equal((await post('confirmar', { ...choose([a, b]), total: 1 })).status, 400);
    assert.equal((await post('cancelar', choose([a, b]))).status, 200);
    assert.equal((await inventory.consultar(p._id, seller._id)).unidadesDisponibles, 1);
    assert.equal((await inventory.consultar(q._id, seller._id)).unidadesDisponibles, 1);
    process.env.BUYER_CART_ENABLED = 'false';
    assert.equal((await fetch(base + '/api/carrito', { headers: { Authorization: `Bearer ${buyerToken}` } })).status, 503);
    process.env.BUYER_CART_ENABLED = 'true';
    assert.equal((await fetch(base + '/api/simular-identidad', { method: 'POST' })).status, 404);
    httpComplete = true;
  });
  await t.test('reinicio real de backend conserva identidad, reservas y confirmacion tras finalizar LIVE', async () => {
    assert.equal((await Live.findById(demoLive._id)).estado, 'finalizado');
    const code = `const m=require('mongoose');(async()=>{await m.connect(process.env.MIO_MONGO_PRUEBAS_URI);const app=require('./src/expressApp');
      const s=app.listen(0,'127.0.0.1',()=>process.send({port:s.address().port}));process.on('message',async x=>{if(x==='stop'){s.closeAllConnections();await new Promise(r=>s.close(r));await m.disconnect();process.exit(0)}})})().catch(()=>process.exit(1));`;
    const env = { ...process.env, MIO_MONGO_PRUEBAS_URI: testUri }; delete env.MONGO_URI; delete env.NODE_TEST_CONTEXT;
    const child = spawn(process.execPath, ['-e', code], { cwd: path.resolve(__dirname, '..'), env, windowsHide: true, stdio: ['ignore', 'ignore', 'ignore', 'ipc'] });
    t.after(() => { if (child.exitCode === null) child.kill(); });
    const port = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Reinicio backend no confirmado')), 15000);
      child.once('message', m => { clearTimeout(timer); resolve(m.port); });
      child.once('error', e => { clearTimeout(timer); reject(e); });
      child.once('exit', c => { clearTimeout(timer); reject(new Error(`Backend fixture termino: ${c}`)); });
    });
    const response = await fetch(`http://127.0.0.1:${port}/api/carrito`, { headers: { Authorization: `Bearer ${tokenExternal}` } });
    assert.equal(response.status, 200); const result = await response.json();
    assert.equal(result.vendedores[0].reservas.length, 2);
    assert.equal(result.vendedores[0].totalActivoCentavos, 100000);
    const confirmacionIds = result.vendedores[0].reservas.map(r => String(r.confirmacionCompraId));
    assert.equal(new Set(confirmacionIds).size, 1);
    await new Promise(resolve => { child.once('close', resolve); child.send('stop'); });
    restartComplete = true;
  });
  fs.writeFileSync(path.resolve(__dirname, '../../docs/integracion/demo-7.3.json'), JSON.stringify({
    measuredAt: new Date().toISOString(), result: demoComplete && httpComplete && restartComplete ? 'PASSED' : 'FAILED',
    mongodb: 'REAL_LOCAL_REPLICA_SET', http: 'REAL_LOOPBACK',
    live: 'SIMULATED', identity: 'PRIVATE_TEST_ADAPTERS_SIMULATED', products: 2,
    reservations: 2, confirmedTogether: demoComplete, totalCentavos: 100000, paidOrdersCreatedByConfirmation: 0,
    survivesLiveEnd: demoComplete, survivesBackendRestart: restartComplete, noAccountRequiredAtCapture: demoComplete,
    noPublicIdentitySimulationEndpoint: httpComplete,
  }, null, 2) + '\n');
});
