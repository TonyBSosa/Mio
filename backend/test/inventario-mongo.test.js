const { test } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { spawn } = require('node:child_process');
const path = require('node:path');
const User = require('../src/models/users');
const Producto = require('../src/models/productos');
const Cliente = require('../src/models/clientes');
const Pedido = require('../src/models/pedidos');
const Solicitud = require('../src/models/solicitudApartado');
const Perfil = require('../src/models/perfilVendedor');
const Comprobante = require('../src/models/comprobante');
const inventory = require('../src/services/inventarioService');
const orders = require('../src/services/pedidoService');
const requests = require('../src/services/solicitudApartadoService');
const expiration = require('../src/services/expiracionReservasService');
const products = require('../src/services/productoService');
const uri = process.env.MIO_MONGO_PRUEBAS_URI;

test('Inventario central: replica set real, piezas y canales comerciales simulados', { skip: !uri }, async t => {
  assert.match(uri, /^mongodb:\/\/127\.0\.0\.1:27182\/mio_pruebas_[a-z0-9_]+\?replicaSet=mioPruebas$/);
  const testUri = uri.replace('?replicaSet', '_inventario72?replicaSet');
  await mongoose.connect(testUri, { serverSelectionTimeoutMS: 8000 });
  t.after(() => mongoose.disconnect());
  assert.equal((await mongoose.connection.db.admin().command({ hello: 1 })).setName, 'mioPruebas');
  await Promise.all([User, Producto, Cliente, Pedido, Solicitud, Perfil, Comprobante].map(m => m.init()));
  process.env.NODE_ENV = 'test'; process.env.RESERVAS_PRUEBA_HABILITADAS = 'true';
  const [seller, other, a, b] = await User.create(['vendedor', 'vendedor', 'cliente', 'cliente'].map((rol, i) => ({
    nombre: `Fixture inventario ${i}`, email: `inventory-${i}@example.invalid`, password: 'hash-solo-fixture', rol,
  })));
  process.env.RESERVAS_PRUEBA_VENDEDORES = String(seller._id);
  await Perfil.create({ vendedorId: seller._id, nombrePublico: 'Tienda ficticia', activo: true, plazoReservaDias: 3 });
  const client = await Cliente.create({ vendedorId: seller._id, nombre: 'Cliente ficticio', usuarioId: a._id });
  let seq = 0;
  const piece = (extra = {}) => Producto.create({ vendedorId: seller._id, nombre: 'Pieza ficticia', codigo: `INV-${++seq}`, precio: 100, ...extra });
  const request = (p, buyer = a) => requests.crear({ productoId: String(p._id) }, buyer);
  const confirm = r => requests.resolver(String(r._id), 'confirmar', seller);
  const manual = (p, extra = {}) => orders.crearPedido({ clienteId: String(client._id), productoId: String(p._id), precio: 100, ...extra }, seller._id);
  const status = p => inventory.consultar(p._id, seller._id);
  await t.test('documentos antiguos sin campos nuevos: disponible, inactiva y apartado manual conservador', async () => {
    const free = await piece(), inactive = await piece({ estado: 'inactivo' }), blocked = await piece({ estado: 'apartado' });
    assert.equal((await status(free)).unidadesDisponibles, 1);
    assert.equal((await status(inactive)).disponibilidad, 'inactiva');
    assert.equal((await status(blocked)).disponibilidad, 'bloqueada_revision');
    assert.equal((await Producto.collection.findOne({ _id: free._id })).asignacionPedidoId, undefined);
    await assert.rejects(manual(inactive), { status: 409 });
    await assert.rejects(request(blocked), { status: 409 });
  });
  await t.test('solicitud pendiente no consume; confirmar ocupa exactamente una pieza', async () => {
    const p = await piece(), r = await request(p);
    assert.equal((await status(p)).disponible, true);
    await confirm(r); assert.equal((await status(p)).disponibilidad, 'reservada');
    assert.equal((await status(p)).unidadesDisponibles, 0);
    const before = await Producto.findById(p._id).lean();
    await assert.rejects(confirm(r), { status: 409 });
    assert.deepEqual(await Producto.findById(p._id).lean(), before);
    await assert.rejects(request(p, b), { status: 409 });
    await assert.rejects(manual(p), { status: 409 });
  });
  await t.test('repetir comando interno de reserva con el mismo ID no descuenta de nuevo', async () => {
    const p = await piece(), r = await request(p); await confirm(r);
    const before = await Producto.findById(p._id).lean();
    await inventory.transaccion(tx => inventory.reservarSolicitud(r, tx));
    assert.deepEqual(await Producto.findById(p._id).lean(), before);
  });
  await t.test('dos compradores sobre ultima pieza: un solo ganador', async () => {
    const p = await piece(), ra = await request(p), rb = await request(p, b);
    const results = await Promise.allSettled([confirm(ra), confirm(rb)]);
    assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
    assert.equal(results.find(r => r.status === 'rejected').reason.status, 409);
    assert.equal(await Solicitud.countDocuments({ productoId: p._id, estado: 'confirmada' }), 1);
  });
  await t.test('competencia manual/vitrina/canal futuro usa la misma pieza', async () => {
    for (let n = 0; n < 4; n++) {
      const p = await piece(), r = await request(p);
      const results = await Promise.allSettled([manual(p), confirm(r)]);
      assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
      assert.equal(await Pedido.countDocuments({ productoId: p._id, canceladoEn: null }) +
        await Solicitud.countDocuments({ productoId: p._id, estado: 'confirmada' }), 1);
      assert.equal((await status(p)).unidadesDisponibles, 0);
    }
  });
  await t.test('pedidos manuales repetidos no duplican asignacion; cantidad vinculada siempre uno', async () => {
    const p = await piece(); await assert.rejects(manual(p, { cantidad: 2 }), { status: 400 });
    await assert.rejects(manual(p, { cantidad: -1 }), { status: 400 });
    await assert.rejects(manual(p, { cantidad: 0.5 }), { status: 400 });
    const order = await manual(p);
    assert.equal(String((await Producto.findById(p._id)).asignacionPedidoId), String(order._id));
    await assert.rejects(manual(p), { status: 409 });
    await assert.rejects(orders.actualizarPedido(String(order._id), { cantidad: 2 }, seller._id), { status: 400 });
    assert.equal(await Pedido.countDocuments({ productoId: p._id }), 1);
  });
  await t.test('cancelacion manual libera una vez y un replay no libera el pedido siguiente', async () => {
    const p = await piece(), first = await manual(p);
    await orders.eliminarPedido(String(first._id), seller._id);
    assert.equal((await status(p)).disponible, true);
    assert.ok((await Pedido.findById(first._id)).inventarioLiberadoEn);
    await assert.rejects(orders.eliminarPedido(String(first._id), seller._id), { status: 404 });
    const second = await manual(p);
    const old = await inventory.transaccion(tx => inventory.liberarPedido(p._id, seller._id, tx, first._id));
    assert.equal(old, null);
    assert.equal(String((await Producto.findById(p._id)).asignacionPedidoId), String(second._id));
  });
  await t.test('reserva cancelada no libera una reserva posterior', async () => {
    const p = await piece(), r = await request(p); await confirm(r);
    await requests.cancelar(String(r._id), a); assert.equal((await status(p)).disponible, true);
    const next = await request(p, b); await confirm(next);
    assert.equal(await inventory.transaccion(tx => inventory.liberarSolicitud(r, tx)), null);
    assert.equal(String((await Producto.findById(p._id)).reservaSolicitudId), String(next._id));
  });
  await t.test('vencimientos concurrentes y repetidos liberan una sola vez', async () => {
    const p = await piece(), r = await request(p); await confirm(r);
    await Solicitud.updateOne({ _id: r._id }, { $set: { venceEn: new Date(Date.now() - 1000) } });
    const results = await Promise.all([expiration.procesar({ productoId: p._id }), expiration.procesar({ productoId: p._id })]);
    assert.equal(results.reduce((n, r) => n + r.liberadas, 0), 1);
    assert.equal((await expiration.procesar({ productoId: p._id })).liberadas, 0);
    assert.equal((await status(p)).disponible, true);
  });
  await t.test('pieza vendida y comprobante protegido no se liberan al vencer', async () => {
    const sold = await piece(); await manual(sold, { estadoPago: 'pagado' });
    assert.equal((await status(sold)).disponibilidad, 'vendida');
    assert.equal((await expiration.procesar({ productoId: sold._id })).liberadas, 0);
    const p = await piece(), r = await request(p); await confirm(r);
    await Solicitud.updateOne({ _id: r._id }, { $set: { estado: 'comprobante_en_revision', comprobanteRecibidoEn: new Date(), venceEn: new Date(0) } });
    assert.equal((await expiration.procesar({ productoId: p._id })).liberadas, 0);
    assert.equal((await status(p)).disponible, false);
    await assert.rejects(requests.cancelar(String(r._id), a), { status: 409 });
  });
  await t.test('rollback de pedido y cancelacion conserva asignaciones coherentes', async () => {
    const p = await piece();
    const mock = t.mock.method(Pedido, 'create', async () => { throw new Error('fallo pedido'); });
    await assert.rejects(manual(p), /fallo pedido/); mock.mock.restore();
    assert.equal((await status(p)).disponible, true); assert.equal((await Producto.findById(p._id)).asignacionPedidoId, undefined);
    const order = await manual(p);
    const fail = t.mock.method(Producto, 'findOneAndUpdate', async () => { throw new Error('fallo liberar'); });
    await assert.rejects(orders.eliminarPedido(String(order._id), seller._id), /fallo liberar/); fail.mock.restore();
    assert.equal((await Pedido.findById(order._id)).canceladoEn, null);
    assert.equal((await Pedido.findById(order._id)).inventarioLiberadoEn, undefined);
    assert.equal((await status(p)).disponibilidad, 'asignada_pedido');
  });
  await t.test('edicion y eliminacion no pueden reactivar piezas asignadas; metadatos manuales compatibles', async () => {
    const p = await piece(), order = await manual(p);
    await assert.rejects(products.actualizarEstadoProducto(String(p._id), 'activo', seller._id), { status: 409 });
    await assert.rejects(products.eliminarProducto(String(p._id), seller._id), { status: 409 });
    assert.equal((await products.actualizarProducto(String(p._id), { descripcion: 'Cambio permitido' }, seller._id)).descripcion, 'Cambio permitido');
    await assert.rejects(products.actualizarProducto(String(p._id), { stock: 100 }, seller._id), { status: 400 });
    await assert.rejects(products.actualizarProducto(String(p._id), { asignacionPedidoId: order._id }, seller._id), { status: 400 });
    await assert.rejects(products.crearProducto({ nombre: 'Prueba', precio: 1, cantidad: 100 }, seller._id), { status: 400 });
  });
  await t.test('aislamiento de vendedor en consulta, asignacion, edicion y cancelacion', async () => {
    const p = await piece(), r = await request(p);
    assert.equal(await inventory.consultar(p._id, other._id), null);
    assert.equal(await inventory.transaccion(tx => inventory.asignarPedido(p._id, other._id, tx, new mongoose.Types.ObjectId())), null);
    assert.equal(await inventory.editar(p._id, other._id, { estado: 'activo' }), null);
    await assert.rejects(requests.resolver(String(r._id), 'confirmar', other), { status: 404 });
    const order = await manual(p);
    await assert.rejects(orders.eliminarPedido(String(order._id), other._id), { status: 404 });
  });
  await t.test('pedido historico sin referencia nueva se cancela sin migracion masiva', async () => {
    const p = await piece({ estado: 'apartado' });
    const order = await Pedido.create({ productoId: p._id, clienteId: client._id, vendedorId: seller._id, producto: p.nombre, precio: 100 });
    assert.equal((await Producto.findById(p._id)).asignacionPedidoId, undefined);
    await orders.eliminarPedido(String(order._id), seller._id);
    assert.equal((await status(p)).disponible, true);
    assert.ok((await Pedido.findById(order._id)).inventarioLiberadoEn);
  });
  await t.test('datos historicos contradictorios fallan cerrado sin reparacion automatica', async () => {
    const p = await piece();
    await Pedido.create({ productoId: p._id, clienteId: client._id, vendedorId: seller._id, producto: p.nombre, precio: 100 });
    const before = await Producto.findById(p._id).lean();
    assert.equal((await status(p)).disponible, false);
    assert.equal((await inventory.listarDisponibles(seller._id)).some(x => String(x._id) === String(p._id)), false);
    await assert.rejects(manual(p), { status: 409 });
    await assert.rejects(request(p), { status: 409 });
    assert.deepEqual(await Producto.findById(p._id).lean(), before);
  });
  await t.test('confirmar venta rechaza pedidos historicos contradictorios y no reasigna la pieza', async () => {
    const p = await piece(), r = await request(p); await confirm(r);
    const paid = await Pedido.create({ productoId: p._id, vendedorId: seller._id, clienteId: client._id,
      reservaSolicitudId: r._id, producto: p.nombre, precio: 100, estadoPago: 'pagado' });
    await Pedido.create({ productoId: p._id, vendedorId: seller._id, clienteId: client._id, producto: p.nombre, precio: 100 });
    const before = await Producto.findById(p._id).lean();
    await assert.rejects(inventory.transaccion(tx => inventory.confirmarVenta(r, paid, tx)), { status: 409 });
    assert.deepEqual(await Producto.findById(p._id).lean(), before);
  });
  await t.test('mutacion fuera de transaccion y referencias invalidas se rechazan', async () => {
    const p = await piece();
    await assert.rejects(inventory.asignarPedido(p._id, seller._id, null, new mongoose.Types.ObjectId()), { status: 503 });
    await assert.rejects(inventory.consultar({ $ne: null }, seller._id), { status: 400 });
    assert.equal((await status(p)).disponible, true);
  });
  await t.test('reinicio real del backend conserva reserva y recupera vencimiento ocurrido mientras estuvo detenido', async () => {
    const p = await piece(), r = await request(p); await confirm(r);
    const backend = path.resolve(__dirname, '..');
    const code = `const m=require('mongoose');
      (async()=>{if(!/^mongodb:\\/\\/127\\.0\\.0\\.1:27182\\/mio_pruebas_[a-z0-9_]+\\?replicaSet=mioPruebas$/.test(process.env.MIO_MONGO_PRUEBAS_URI))throw Error('DB no aislada');
      await m.connect(process.env.MIO_MONGO_PRUEBAS_URI); const app=require('./src/expressApp');
      const server=app.listen(0,'127.0.0.1',()=>process.send({port:server.address().port}));
      process.on('message',async msg=>{if(msg==='stop'){server.closeAllConnections();await new Promise(r=>server.close(r));await m.disconnect();process.exit(0)}})})().catch(()=>process.exit(1));`;
    async function start() {
      const env = { ...process.env, NODE_ENV: 'test', MIO_MONGO_PRUEBAS_URI: testUri };
      delete env.MONGO_URI; delete env.NODE_TEST_CONTEXT;
      const child = spawn(process.execPath, ['-e', code], { cwd: backend, env, windowsHide: true, stdio: ['ignore', 'ignore', 'ignore', 'ipc'] });
      t.after(() => { if (child.exitCode === null) child.kill(); });
      const port = await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Backend de prueba no inicio')), 15000);
        child.once('message', m => { clearTimeout(timer); resolve(m.port); });
        child.once('error', e => { clearTimeout(timer); reject(e); });
        child.once('exit', code => { clearTimeout(timer); reject(new Error(`Backend de prueba termino: ${code}`)); });
      });
      return { port, stop: () => new Promise(resolve => { child.once('close', resolve); child.send('stop'); }) };
    }
    const first = await start();
    const url = port => `http://127.0.0.1:${port}/api/public/catalogo/${seller._id}`;
    let response = await fetch(url(first.port)); assert.equal(response.status, 200);
    const articuloReservado=(await response.json()).productos.find(x=>x._id===String(p._id));
    assert.equal(articuloReservado?.disponible,false);
    assert.equal(articuloReservado?.disponibilidad,'reservada');
    await first.stop();
    await Solicitud.updateOne({ _id: r._id }, { $set: { venceEn: new Date(Date.now() - 1000) } });
    const second = await start();
    response = await fetch(url(second.port)); assert.equal(response.status, 200);
    assert.equal((await response.json()).productos.some(x => x._id === String(p._id)), true);
    assert.equal((await Solicitud.findById(r._id)).estado, 'expirada');
    assert.equal((await expiration.procesar({ productoId: p._id })).liberadas, 0);
    await second.stop();
  });
});
