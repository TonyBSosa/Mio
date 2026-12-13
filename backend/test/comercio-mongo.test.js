const { test } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const sharp = require('sharp');
const User = require('../src/models/users');
const Producto = require('../src/models/productos');
const Solicitud = require('../src/models/solicitudApartado');
const Comprobante = require('../src/models/comprobante');
const Cliente = require('../src/models/clientes');
const Pedido = require('../src/models/pedidos');
const Perfil = require('../src/models/perfilVendedor');
const Confirmation = require('../src/models/confirmacionCompra');
const Audit = require('../src/models/auditoriaComercial');
const requests = require('../src/services/solicitudApartadoService');
const cart = require('../src/services/carritoService').createCarritoService();
const proofs = require('../src/services/comprobanteService');
const storage = require('../src/services/comprobanteStorage');
const expiration = require('../src/services/expiracionReservasService');
const clock = require('../src/services/reloj');
const policy = require('../src/services/comercioPolicy');
const uri = process.env.MIO_MONGO_PRUEBAS_URI;

test('Comercio convencional: configuración production, Mongo local desechable y storage simulado', { skip: !uri }, async t => {
  assert.match(uri, /^mongodb:\/\/127\.0\.0\.1:27182\/mio_pruebas_[a-z0-9_]+\?replicaSet=mioPruebas$/);
  await mongoose.connect(uri.replace('?replicaSet', '_comercio?replicaSet'), { serverSelectionTimeoutMS: 8000 });
  t.after(async () => {
    assert.match(mongoose.connection.name, /^mio_pruebas_.*_comercio$/);
    await mongoose.connection.dropDatabase(); await mongoose.disconnect();
  });
  for (const model of [User, Producto, Solicitud, Comprobante, Cliente, Pedido, Perfil, Confirmation, Audit])
    await model.init();
  const vars = { NODE_ENV: 'production', COMMERCE_ENABLED: 'false', LIVE_CAPTURE_MODE: 'off',
    LIVE_PURCHASE_DETECTION_ENABLED: 'false', BUYER_TIKTOK_LOGIN_ENABLED: 'false',
    BUYER_LINKING_MODE: 'off', BUYER_CART_ENABLED: 'false', LIVE_CATALOG_POLICY_ENABLED: 'false' };
  for (const [key, value] of Object.entries(vars)) {
    const previous = process.env[key]; process.env[key] = value;
    t.after(() => { if (previous === undefined) delete process.env[key]; else process.env[key] = previous; });
  }
  delete process.env.MIO_DEV_PROFILE;
  t.mock.method(globalThis, 'fetch', () => assert.fail('Nunca conectar proveedores reales'));
  let now = Date.UTC(2030, 0, 1);
  t.mock.method(clock, 'ahora', () => new Date(now));
  let configured = true;
  const files = new Map(), removed = [];
  t.mock.method(storage, 'configurado', () => configured);
  t.mock.method(storage, 'subir', async (key, buffer) => files.set(key, buffer));
  t.mock.method(storage, 'eliminar', async key => { removed.push(key); files.delete(key); });
  t.mock.method(storage, 'firmar', async key => {
    assert.ok(files.has(key)); return { url: 'https://storage.example.invalid/synthetic', duraSegundos: 60 };
  });
  const [seller, otherSeller, buyer, stranger] = await User.create(['vendedor', 'vendedor', 'cliente', 'cliente'].map((rol, i) => ({
    nombre: 'Fixture comercio ' + i, email: 'commerce-' + i + '@example.invalid', password: 'no-login-fixture', rol,
  })));
  const external = await User.create({ nombre: 'External fixture', rol: 'cliente', authenticationMode: 'external' });
  await Perfil.create({ vendedorId: seller._id, nombrePublico: 'Tienda ficticia', plazoReservaDias: 3 });
  let seq = 0;
  const piece = () => Producto.create({ nombre: 'Pieza ficticia', vendedorId: seller._id, codigo: 'COM-' + ++seq, precio: 350 });
  const create = async () => {
    const product = await piece();
    const dto = await requests.crear({ productoId: product.id, commercialVersion: 'forged', esPrueba: true }, buyer);
    return { product, id: String(dto._id) };
  };
  const reserve = async () => {
    const c = await create(); await requests.resolver(c.id, 'confirmar', seller); return c;
  };
  const choose = c => ({ vendedorId: seller.id, reservaIds: [c.id] });
  const image = await sharp({ create: { width: 16, height: 16, channels: 3, background: '#199970' } }).png().toBuffer();
  const upload = c => proofs.subir(c.id, buyer, { buffer: image, size: image.length, mimetype: 'image/png' });
  let historical, createdOff;
  await t.test('flag ausente, false o inválido: no habilita ni permite falsificar marca', async () => {
    for (const value of [undefined, 'false', 'TRUE', '1']) {
      if (value === undefined) delete process.env.COMMERCE_ENABLED; else process.env.COMMERCE_ENABLED = value;
      assert.equal(policy.enabled(), false);
      await assert.rejects(cart.consultar(buyer), { status: 503 });
    }
    process.env.COMMERCE_ENABLED = 'false';
    createdOff = await create();
    assert.equal((await Solicitud.findById(createdOff.id)).commercialVersion, undefined);
    await assert.rejects(requests.resolver(createdOff.id, 'confirmar', seller), { status: 503 });
    const product = await piece();
    const old = await Solicitud.collection.insertOne({ compradorId: buyer._id, vendedorId: seller._id,
      productoId: product._id, compradorNombre: buyer.nombre, productoNombre: product.nombre,
      tiendaNombre: 'Tienda histórica', estado: 'pendiente', precioRegistrado: 350,
      createdAt: new Date('2001-01-01'), updatedAt: new Date('2001-01-01') });
    historical = { product, id: String(old.insertedId) };
    assert.equal((await expiration.procesar()).omitido, true);
  });
  process.env.COMMERCE_ENABLED = 'true';
  await t.test('creadas apagado: sin marca tras activar; consultar, cancelar/rechazar y recrear permite salir', async () => {
    assert.equal((await Solicitud.findById(createdOff.id)).commercialVersion, undefined);
    await assert.rejects(requests.resolver(createdOff.id, 'confirmar', seller), { status: 409 });
    await assert.rejects(cart.revisar(choose(createdOff), buyer), { status: 404 });
    await assert.rejects(cart.confirmar(choose(createdOff), buyer), { status: 404 });
    await assert.rejects(cart.cancelar(choose(createdOff), buyer), { status: 404 });
    await assert.rejects(proofs.verificarCarga(createdOff.id, buyer), { status: 409 });
    assert.equal(String((await requests.obtener(createdOff.id, buyer))._id), createdOff.id);
    assert.ok((await requests.listar(seller)).some(r => String(r._id) === createdOff.id));
    await requests.cancelar(createdOff.id, buyer);
    assert.equal(await Solicitud.findById(createdOff.id), null);
    const replacement = await requests.crear({ productoId: createdOff.product.id }, buyer);
    assert.equal((await Solicitud.findById(replacement._id)).commercialVersion, policy.VERSION);
    await requests.resolver(String(replacement._id), 'confirmar', seller);
    await requests.cancelar(String(replacement._id), buyer);
    process.env.COMMERCE_ENABLED = 'false';
    const rejected = await create();
    process.env.COMMERCE_ENABLED = 'true';
    await requests.resolver(rejected.id, 'rechazar', seller);
    assert.equal(await Solicitud.findById(rejected.id), null);
  });
  await t.test('solo compradores locales; marcador inmutable asignado al crear y precio del servidor', async () => {
    const product = await piece();
    await assert.rejects(requests.crear({ productoId: product.id }, external), { status: 403 });
    await assert.rejects(cart.consultar(external), { status: 403 });
    const c = await reserve();
    const r = await Solicitud.findById(c.id).lean();
    assert.equal(r.commercialVersion, policy.VERSION); assert.equal(r.esPrueba, false);
    assert.equal(r.precioConfirmado, 350);
    await Solicitud.updateOne({ _id: c.id }, { $set: { commercialVersion: 'forged' } });
    assert.equal((await Solicitud.findById(c.id)).commercialVersion, policy.VERSION);
    await cart.cancelar(choose(c), buyer);
  });
  await t.test('históricos sin marca: no adoptar, confirmar, vencer ni limpiar, aunque sus fechas coincidan', async () => {
    await Solicitud.updateOne({ _id: historical.id }, { $set: { estado: 'confirmada',
      confirmadoEn: new Date(now), venceEn: new Date(now - 1), precioConfirmado: 350 } });
    await Producto.updateOne({ _id: historical.product._id }, { $set: { estado: 'apartado', reservaSolicitudId: historical.id } });
    const oldProof = await Comprobante.create({ reservaId: historical.id, compradorId: buyer._id, vendedorId: seller._id,
      clavePrivada: seller.id + '/' + historical.id + '/' + new mongoose.Types.ObjectId() + '.webp',
      tipo: 'image/webp', tamano: 1, estado: 'preparando', finalizaCargaEn: new Date(now - 1) });
    const before = await Solicitud.collection.findOne({ _id: new mongoose.Types.ObjectId(historical.id) });
    const proofBefore = await Comprobante.collection.findOne({ _id: oldProof._id });
    await assert.rejects(requests.confirmarReserva({ _id: historical.id, vendedorId: seller._id }, 3), { status: 409 });
    await assert.rejects(cart.confirmar(choose(historical), buyer), { status: 404 });
    await assert.rejects(cart.cancelar(choose(historical), buyer), { status: 404 });
    await assert.rejects(proofs.verificarCarga(historical.id, buyer), { status: 409 });
    await expiration.procesar();
    assert.equal((await proofs.listar(historical.id, buyer)).cargaHabilitada, false);
    await proofs.limpiarCargas();
    assert.deepEqual(await Solicitud.collection.findOne({ _id: before._id }), before);
    assert.deepEqual(await Comprobante.collection.findOne({ _id: oldProof._id }), proofBefore);
    assert.equal((await Producto.findById(historical.product._id)).estado, 'apartado');
  });
  await t.test('propiedad por comprador/tienda y exclusión externa incluso con marca aparente', async () => {
    const c = await reserve();
    assert.equal((await cart.consultar(stranger)).vendedores.length, 0);
    await assert.rejects(cart.confirmar(choose(c), stranger), { status: 404 });
    await assert.rejects(cart.cancelar(choose(c), stranger), { status: 404 });
    await assert.rejects(requests.resolver(c.id, 'confirmar', otherSeller), { status: 404 });
    await assert.rejects(proofs.verificarCarga(c.id, stranger), { status: 404 });
    const r = await Solicitud.findById(c.id).lean();
    assert.equal(policy.managed({ ...r, emisorId: new mongoose.Types.ObjectId() }), false);
    assert.equal(policy.managed({ ...r, liveId: new mongoose.Types.ObjectId() }), false);
    const senderFixture = await Solicitud.create({ ...r, _id: new mongoose.Types.ObjectId(), productoId: (await piece())._id,
      compradorId: undefined, emisorId: new mongoose.Types.ObjectId(), estado: 'pendiente' });
    await assert.rejects(requests.resolver(senderFixture.id, 'confirmar', seller), { status: 503 });
    await cart.cancelar(choose(c), buyer);
  });
  await t.test('carrito: concurrencia e idempotencia; confirmación no es pago; aprobación produce un pedido', async () => {
    const c = await reserve();
    assert.equal((await cart.revisar(choose(c), buyer)).totalCentavos, 35000);
    await assert.rejects(cart.confirmar({ ...choose(c), totalCentavos: 1 }, buyer), { status: 400 });
    const results = await Promise.allSettled([cart.confirmar(choose(c), buyer), cart.confirmar(choose(c), buyer)]);
    assert.ok(results.some(r => r.status === 'fulfilled'));
    assert.equal((await cart.confirmar(choose(c), buyer)).repetida, true);
    assert.equal(await Confirmation.countDocuments({ 'lineas.reservaId': c.id }), 1);
    assert.equal(await Pedido.countDocuments({ reservaSolicitudId: c.id }), 0);
    const proof = await upload(c);
    assert.equal((await proofs.accesoTemporal(c.id, proof._id.toString(), buyer)).duraSegundos, 60);
    await assert.rejects(proofs.accesoTemporal(c.id, proof._id.toString(), otherSeller), { status: 404 });
    await assert.rejects(cart.cancelar(choose(c), buyer), { status: 409 });
    await proofs.revisar(c.id, proof._id.toString(), seller, 'aprobar');
    await proofs.revisar(c.id, proof._id.toString(), seller, 'aprobar');
    assert.equal(await Pedido.countDocuments({ reservaSolicitudId: c.id }), 1);
    assert.equal((await Solicitud.findById(c.id)).estado, 'pagada');
  });
  await t.test('reserva aceptada carga comprobante directamente, sin confirmar carrito; solo aprobación crea pedido', async () => {
    const c = await reserve();
    const inicial = await Solicitud.findById(c.id).lean();
    assert.equal(inicial.compradorConfirmadoEn, undefined);
    assert.equal(inicial.confirmacionCompraId, undefined);
    assert.equal((await proofs.listar(c.id, buyer)).cargaHabilitada, true);
    const proof = await upload(c);
    assert.equal((await Solicitud.findById(c.id)).estado, 'comprobante_en_revision');
    assert.ok((await requests.listar(seller)).some(r => String(r._id) === c.id && r.estado === 'comprobante_en_revision'));
    assert.equal(await Confirmation.countDocuments({ 'lineas.reservaId': c.id }), 0);
    assert.equal(await Pedido.countDocuments({ reservaSolicitudId: c.id }), 0);
    await assert.rejects(proofs.revisar(c.id, String(proof._id), otherSeller, 'aprobar'), { status: 404 });
    await proofs.revisar(c.id, String(proof._id), seller, 'aprobar');
    const pedido = await Pedido.findOne({ reservaSolicitudId: c.id }).lean();
    assert.equal(pedido.estadoPago, 'pagado');
    assert.equal(pedido.estadoEntrega, 'pendiente');
    assert.equal((await Solicitud.findById(c.id)).estado, 'pagada');
  });
  await t.test('error transaccional conserva reserva/comprobante y no deja pedido parcial', async () => {
    const c = await reserve(), proof = await upload(c);
    const mock = t.mock.method(Pedido, 'create', async () => { throw new Error('Fallo sintético de pedido'); });
    await assert.rejects(proofs.revisar(c.id, String(proof._id), seller, 'aprobar'));
    mock.mock.restore();
    assert.equal(await Pedido.countDocuments({ reservaSolicitudId: c.id }), 0);
    assert.equal((await Solicitud.findById(c.id)).estado, 'comprobante_en_revision');
    assert.equal((await Comprobante.findById(proof._id)).estado, 'en_revision');
    await proofs.revisar(c.id, String(proof._id), seller, 'aprobar');
  });
  await t.test('baja o cambio de rol del comprador no bloquea al vendedor ni habilita al comprador', async () => {
    for (const change of [{ estado: 'inactivo' }, { rol: 'vendedor', roles: ['vendedor'] }]) {
      const c = await reserve(), proof = await upload(c);
      await User.updateOne({ _id: buyer._id }, { $set: change });
      try {
        await assert.rejects(cart.consultar(buyer), { status: 403 });
        await proofs.revisar(c.id, String(proof._id), seller, 'aprobar');
        assert.equal((await Solicitud.findById(c.id)).estado, 'pagada');
        assert.equal(await Pedido.countDocuments({ reservaSolicitudId: c.id }), 1);
      } finally { await User.updateOne({ _id: buyer._id }, { $set: { estado: 'activo', rol: 'cliente' }, $unset: { roles: '' } }); }
    }
  });
  await t.test('cancelación conserva historial y libera solo su pieza; rechazo conserva solicitud', async () => {
    const c = await reserve();
    await requests.cancelar(c.id, buyer);
    assert.equal((await Solicitud.findById(c.id)).estado, 'cancelada');
    assert.equal((await Producto.findById(c.product._id)).estado, 'activo');
    assert.equal((await cart.cancelar(choose(c), buyer)).canceladas, 0);
    const pending = await create();
    await requests.resolver(pending.id, 'rechazar', seller);
    assert.equal((await Solicitud.findById(pending.id)).estado, 'rechazada');
  });
  await t.test('vencimiento y corrección: solo marcadas; comprobantes en revisión mantienen stock', async () => {
    const c = await reserve();
    await Solicitud.updateOne({ _id: c.id }, { $set: { venceEn: new Date(now - 1) } });
    assert.equal((await expiration.procesar({ productoId: c.product._id })).liberadas, 1);
    assert.equal((await Producto.findById(c.product._id)).estado, 'activo');
    const snapshot = await Solicitud.collection.findOne({ _id: new mongoose.Types.ObjectId(c.id) });
    const second = await expiration.procesar({ productoId: c.product._id });
    assert.equal(second.expiradas, 0); assert.equal(second.liberadas, 0);
    assert.deepEqual(await Solicitud.collection.findOne({ _id: snapshot._id }), snapshot);
    const correction = await reserve(), proof = await upload(correction);
    await proofs.revisar(correction.id, String(proof._id), seller, 'rechazar', 'Imagen ilegible');
    await Solicitud.updateOne({ _id: correction.id }, { $set: { corregirHasta: new Date(now - 1) } });
    assert.equal((await expiration.procesar({ productoId: correction.product._id })).liberadas, 1);
    const reviewing = await reserve(); await upload(reviewing);
    now += 8 * 86400000;
    assert.equal((await expiration.procesar({ productoId: reviewing.product._id })).liberadas, 0);
    assert.equal((await Solicitud.findById(reviewing.id)).estado, 'comprobante_en_revision');
  });
  await t.test('carga fallida: limpieza limitada a marcadas; flag apagado no muta ni libera', async () => {
    const c = await reserve();
    configured = false; await assert.rejects(proofs.verificarCarga(c.id, buyer), { status: 503 }); configured = true;
    const mock = t.mock.method(storage, 'subir', async () => { throw Object.assign(new Error('Fallo sintético storage'), { status: 503 }); });
    await assert.rejects(upload(c)); mock.mock.restore();
    const failed = await Comprobante.findOne({ reservaId: c.id }).select('+clavePrivada').lean();
    assert.equal(failed.estado, 'fallido');
    process.env.COMMERCE_ENABLED = 'false';
    const before = await Solicitud.collection.findOne({ _id: new mongoose.Types.ObjectId(c.id) });
    await assert.rejects(cart.consultar(buyer), { status: 503 });
    await assert.rejects(proofs.verificarCarga(c.id, buyer), { status: 503 });
    await assert.rejects(proofs.limpiarCargas(), { status: 503 });
    await assert.rejects(requests.cancelar(c.id, buyer), { status: 503 });
    assert.equal((await expiration.procesar()).omitido, true);
    assert.deepEqual(await Solicitud.collection.findOne({ _id: before._id }), before);
    process.env.COMMERCE_ENABLED = 'true';
    assert.ok((await proofs.limpiarCargas()).eliminados >= 1);
    assert.ok(removed.includes(failed.clavePrivada));
    assert.equal(removed.some(key => key.includes(historical.id)), false);
  });
  await t.test('limpieza por lotes avanza y comando comercial funciona sin tráfico con storage deshabilitado', async () => {
    const c = await reserve();
    const pending = Array.from({ length: 102 }, () => {
      const id = new mongoose.Types.ObjectId();
      return { _id: id, reservaId: c.id, compradorId: buyer._id, vendedorId: seller._id,
        clavePrivada: seller.id + '/' + c.id + '/' + id + '.webp',
        tipo: 'image/webp', tamano: 1, estado: 'fallido', limpiezaPendiente: true };
    });
    await Comprobante.insertMany(pending);
    await proofs.limpiarCargas(); await proofs.limpiarCargas();
    for (const row of pending) assert.ok(removed.includes(row.clavePrivada));
    await Solicitud.updateOne({ _id: c.id }, { $set: { venceEn: new Date(0) } });
    const env = {};
    for (const key of ['PATH', 'Path', 'SystemRoot', 'WINDIR', 'TEMP', 'TMP']) if (process.env[key]) env[key] = process.env[key];
    Object.assign(env, vars, { NODE_ENV: 'production', COMMERCE_ENABLED: 'true',
      MONGO_URI: uri.replace('?replicaSet', '_comercio?replicaSet'),
      SUPABASE_URL: '', SUPABASE_SERVICE_ROLE_KEY: '', SUPABASE_COMPROBANTES_BUCKET: '', MIO_DEV_PROFILE: '' });
    for (let i = 0; i < 2; i++) {
      const result = require('node:child_process').spawnSync(process.execPath, ['src/scripts/expirarReservas.js'], {
        cwd: require('node:path').resolve(__dirname, '..'), env, windowsHide: true, encoding: 'utf8', timeout: 20000,
      });
      assert.equal(result.status, 0, result.stderr);
      const stats = JSON.parse(result.stdout.trim());
      assert.equal(stats.liberadas, i === 0 ? 1 : 0);
      assert.equal(stats.expiradas, i === 0 ? 1 : 0);
    }
    assert.equal((await Solicitud.findById(c.id)).estado, 'expirada');
    assert.equal((await Producto.findById(c.product._id)).estado, 'activo');
  });
  await t.test('no mezclar permisos comerciales y experimentales; DEV conserva su política propia', async () => {
    for (const [key, value] of Object.entries({ BUYER_CART_ENABLED: 'true', BUYER_TIKTOK_LOGIN_ENABLED: 'true',
      LIVE_PURCHASE_DETECTION_ENABLED: 'true', LIVE_CATALOG_POLICY_ENABLED: 'true',
      BUYER_LINKING_MODE: 'experimental', LIVE_CAPTURE_MODE: 'simulated' })) {
      const old = process.env[key]; process.env[key] = value;
      assert.equal(policy.enabled(), false);
      await assert.rejects(cart.consultar(buyer), { status: 503 });
      process.env[key] = old;
    }
    process.env.NODE_ENV = 'test';
    assert.equal(policy.enabled(), false);
    assert.equal(require('../src/services/reservasPruebaPolicy').esEntornoPruebasAislado(), true);
    process.env.NODE_ENV = 'production';
    const original = mongoose.connection.db.admin;
    mongoose.connection.db.admin = () => ({ command: async () => ({ isWritablePrimary: true }) });
    try { await assert.rejects(policy.ready(), { status: 503 }); }
    finally { mongoose.connection.db.admin = original; }
  });
  await require('./helpers/reporte-cases.cjs')(t);
  await require('./helpers/notificacion-reserva-cases.cjs')(t);
});
