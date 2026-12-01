const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const mongoose = require('mongoose');
const Cliente = require('../src/models/clientes');
const Producto = require('../src/models/productos');
const Live = require('../src/models/lives');
const Pedido = require('../src/models/pedidos');
const pedidos = require('../src/repositories/pedidoRepository');
const lives = require('../src/repositories/liveRepository');

test('MongoDB aislado: unicidad, cambios de estado y eliminación concurrente con pedidos', {
  skip: !process.env.MIO_CONCURRENCIA_MONGOD,
}, async t => {
  const tmp = path.resolve(__dirname, '../../tmp');
  fs.mkdirSync(tmp, { recursive: true });
  const dbpath = fs.mkdtempSync(path.join(tmp, 'concurrencia-mongo-'));
  const uri = 'mongodb://127.0.0.1:27197/mio_pruebas_concurrencia?directConnection=true';
  const mongo = spawn(process.env.MIO_CONCURRENCIA_MONGOD, ['--dbpath', dbpath,
    '--port', '27197', '--bind_ip', '127.0.0.1', '--replSet', 'mioConcurrencia',
    '--logpath', path.join(dbpath, 'mongod.log')], { windowsHide: true, stdio: 'ignore' });
  let inicioError, propio = false;
  mongo.on('error', error => { inicioError = error; });
  const cerrado = new Promise(resolve => mongo.once('close', resolve));
  t.after(async () => {
    await mongoose.disconnect();
    mongo.kill(); await cerrado;
    const destino = path.resolve(dbpath);
    assert.ok(destino.startsWith(tmp + path.sep + 'concurrencia-mongo-'));
    if (propio) fs.rmSync(destino, { recursive: true, force: true });
  });
  for (let i = 0; i < 20; i++) {
    if (inicioError) throw inicioError;
    try { await mongoose.connect(uri, { autoIndex: false, serverSelectionTimeoutMS: 500 }); break; }
    catch { /* Solo conectar a la instancia local exclusiva. */ }
  }
  assert.equal(mongoose.connection.readyState, 1);
  const opts = await mongoose.connection.db.admin().command({ getCmdLineOpts: 1 });
  assert.equal(path.resolve(opts.parsed.storage.dbPath), dbpath);
  propio = true;
  await mongoose.connection.db.admin().command({ replSetInitiate: {
    _id: 'mioConcurrencia', members: [{ _id: 0, host: '127.0.0.1:27197' }],
  } });
  let primario = false;
  for (let i = 0; i < 100; i++) {
    if ((await mongoose.connection.db.admin().command({ hello: 1 })).isWritablePrimary) { primario = true; break; }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.ok(primario);
  await Promise.all([Cliente, Producto, Live, Pedido].map(modelo => modelo.createCollection()));

  await t.test('duplicados heredados bloquean activaciones sin modificar datos automáticamente', async () => {
    const vendedorId = new mongoose.Types.ObjectId();
    const duplicados = await Live.create([{ vendedorId, nombre: 'Heredado A', estado: 'activo' },
      { vendedorId, nombre: 'Heredado B', estado: 'activo' }]);
    await assert.rejects(lives.crearLive({ vendedorId: new mongoose.Types.ObjectId(), nombre: 'Nuevo', estado: 'activo' }), { status: 503 });
    assert.equal(await Live.countDocuments({ vendedorId, estado: 'activo' }), 2);
    // Corrección explícita exclusivamente sobre los datos sintéticos de esta prueba.
    await Live.updateOne({ _id: duplicados[1]._id }, { $set: { estado: 'pausado' } });
  });

  await t.test('dos activaciones simultáneas: solo una gana y la otra responde conflicto', async () => {
    const vendedorId = new mongoose.Types.ObjectId();
    const [a, b] = await Live.create([{ vendedorId, nombre: 'A' }, { vendedorId, nombre: 'B' }]);
    const resultados = await Promise.allSettled([
      lives.actualizarPorIdYVendedor(a._id, vendedorId, { estado: 'activo' }, 'programado'),
      lives.actualizarPorIdYVendedor(b._id, vendedorId, { estado: 'activo' }, 'programado'),
    ]);
    assert.equal(resultados.filter(r => r.status === 'fulfilled').length, 1);
    assert.equal(resultados.find(r => r.status === 'rejected').reason.status, 409);
    assert.equal(await Live.countDocuments({ vendedorId, estado: 'activo' }), 1);
    await lives.crearLive({ vendedorId: new mongoose.Types.ObjectId(), nombre: 'Otra tienda', estado: 'activo' });
    const activo = await Live.findOne({ vendedorId, estado: 'activo' });
    await lives.actualizarPorIdYVendedor(activo._id, vendedorId, { estado: 'pausado' }, 'activo');
    await assert.rejects(lives.actualizarPorIdYVendedor(activo._id, vendedorId, { estado: 'finalizado' }, 'activo'), { status: 409 });
    assert.equal((await Live.findById(activo._id)).estado, 'pausado');
  });

  for (const [Modelo, campo, nombre] of [[Cliente, 'clienteId', 'cliente'], [Producto, 'productoId', 'producto'], [Live, 'liveId', 'live']]) {
    await t.test(`${nombre}: eliminar y crear/asignar pedido simultáneamente no deja referencias rotas`, async () => {
      const repo = require(`../src/repositories/${nombre}Repository`);
      for (let i = 0; i < 5; i++) {
        const vendedorId = new mongoose.Types.ObjectId();
        const cliente = await Cliente.create({ vendedorId, nombre: 'Cliente base' });
        const padre = await Modelo.create({ vendedorId, nombre: 'Relacionado', precio: 100 });
        const datos = { vendedorId, clienteId: cliente._id, producto: 'Prueba', precio: 100, [campo]: padre._id };
        let escribir;
        if (campo === 'productoId') {
          datos._id = new mongoose.Types.ObjectId();
          escribir = () => pedidos.transaccion(async session => {
            const pieza = await pedidos.apartarProductoPorIdYVendedor(padre._id, vendedorId, session, datos._id);
            if (!pieza) throw Object.assign(new Error('La pieza ya no está disponible'), { status: 409 });
            return pedidos.crearPedido(datos, session);
          });
        } else if (i % 2 === 0) {
          escribir = () => pedidos.transaccion(session => pedidos.crearPedido(datos, session));
        } else {
          const pedido = await Pedido.create({ vendedorId, clienteId: cliente._id, producto: 'Prueba', precio: 100 });
          escribir = () => pedidos.actualizarPorIdYVendedor(pedido._id, vendedorId, { [campo]: padre._id });
        }
        const resultados = await Promise.allSettled([escribir(), repo.eliminarPorIdYVendedor(padre._id, vendedorId)]);
        assert.ok(resultados.some(r => r.status === 'fulfilled'), 'Al menos una operación debe completar');
        for (const r of resultados.filter(r => r.status === 'rejected')) {
          assert.equal(r.reason.status, 409, String(r.reason));
        }
        const vinculado = await Pedido.exists({ vendedorId, [campo]: padre._id });
        const existente = await Modelo.exists({ _id: padre._id });
        assert.ok(!vinculado || existente, 'Todo pedido persistido conserva su referencia');
        if (vinculado) await assert.rejects(repo.eliminarPorIdYVendedor(padre._id, vendedorId), { status: 409 });
      }
    });
  }
});
