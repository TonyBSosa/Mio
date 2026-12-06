const { test } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const service = require('../src/services/productoService');
const repository = require('../src/repositories/productoRepository');
const Producto = require('../src/models/productos');
const Pedido = require('../src/models/pedidos');
const Solicitud = require('../src/models/solicitudApartado');

test('busqueda: pagina acotada, validacion y caracteres literales', async t => {
  let consulta;
  t.mock.method(repository, 'buscarDisponibles', async (vendedor, opciones) => {
    assert.equal(vendedor, 'tienda'); consulta = opciones;
    return Array.from({ length: 6 }, (_, i) => ({ _id: i }));
  });
  const result = await service.buscarDisponibles('tienda', { q: ' blúsa[1].* ', pagina: '2', categoria: ' Rópa [1].* ' });
  assert.equal(result.articulos.length, 5);
  assert.equal(result.hayMas, true);
  assert.equal(result.pagina, 2);
  assert.equal(consulta.pagina, 2);
  assert.equal(new RegExp(consulta.categoriaPatron,'i').test('ROPA [1].*'),true);
  assert.equal(new RegExp(consulta.categoriaPatron,'i').test('Otras ROPA [1].*'),false);
  const literal = new RegExp(consulta.patron, 'i');
  assert.equal(literal.test('BLUSA[1].*'), true);
  assert.equal(literal.test('BLUSA1xx'), false);
  for (const query of [{ q: {} }, { categoria: {} }, { categoria: 'a'.repeat(1001) }, { q: 'a'.repeat(101) }, { pagina: 0 }, { pagina: 1.5 }, { pagina: 'oops' }]) {
    await assert.rejects(service.buscarDisponibles('tienda', query), { status: 400 });
  }
});

const uri = process.env.MIO_MONGO_PRUEBAS_URI;
test('Mongo real: 1200 piezas, acentos, prioridad exacta, paginacion y aislamiento comercial', { skip: !uri }, async t => {
  assert.match(uri, /^mongodb:\/\/127\.0\.0\.1:27182\/mio_pruebas_[a-z0-9_]+\?replicaSet=mioPruebas$/);
  await mongoose.connect(uri.replace('?replicaSet', '_busqueda?replicaSet'));
  t.after(async () => { assert.match(mongoose.connection.name, /^mio_pruebas_.*_busqueda$/); await mongoose.connection.dropDatabase(); await mongoose.disconnect(); });
  const vendedor = new mongoose.Types.ObjectId(), otro = new mongoose.Types.ObjectId();
  await Producto.init();
  const operacion = '12345678-1234-1234-1234-123456789012';
  const datos = { nombre: 'Registro unico', precio: 50 };
  const [primero, repetido] = await Promise.all([
    service.crearProducto(datos, vendedor, operacion), service.crearProducto(datos, vendedor, operacion),
  ]);
  assert.equal(String(primero._id), String(repetido._id));
  assert.equal(await Producto.countDocuments({ vendedorId: vendedor, registroOperacion: operacion }), 1);
  assert.equal(primero.toJSON().registroOperacion, undefined);
  assert.equal(primero.toJSON().registroHuella, undefined);
  assert.equal(String((await service.crearProducto(datos, vendedor, operacion))._id), String(primero._id));
  await assert.rejects(service.crearProducto({ ...datos, precio: 60 }, vendedor, operacion), { status: 409 });
  await assert.rejects(service.crearProducto(datos, vendedor, 'invalida'), { status: 400 });
  assert.notEqual(String((await service.crearProducto(datos, otro, operacion))._id), String(primero._id));
  await Producto.insertMany(Array.from({ length: 1200 }, (_, i) => ({ vendedorId: vendedor, codigo: `SKU-${i}`, nombre: `Blúsa número ${i}`, precio: i, estado: 'activo', categoria: i % 2 ? 'Ropa deportiva' : 'CALZADO' })));
  await Producto.create([
    { vendedorId: vendedor, codigo: 'SKU-1-EXTRA', nombre: 'Blusa extra', precio: 1, categoria: 'Calzado' },
    { vendedorId: otro, codigo: 'AJENO', nombre: 'Blúsa otra tienda', precio: 1, categoria: 'Solo otra tienda' },
    { vendedorId: vendedor, codigo: 'INACTIVO', nombre: 'Blúsa oculta', precio: 1, categoria: 'Solo oculta', estado: 'inactivo' },
    { vendedorId: vendedor, codigo: 'ASIGNADO', nombre: 'Blúsa asignada', precio: 1, asignacionPedidoId: new mongoose.Types.ObjectId() },
    { vendedorId: vendedor, codigo: 'RESERVADO', nombre: 'Blúsa reservada', precio: 1, reservaSolicitudId: new mongoose.Types.ObjectId() },
  ]);
  const legado = await Producto.create({ vendedorId: vendedor, codigo: 'LEGADO', nombre: 'Blúsa legado', precio: 1, categoria: 'Solo legado' });
  await Pedido.collection.insertOne({ vendedorId: vendedor, productoId: legado._id });
  const reserva = await Producto.create({ vendedorId: vendedor, codigo: 'LEGADO-RESERVA', nombre: 'Blúsa legado reserva', precio: 1, categoria: 'Solo reserva legado' });
  await Solicitud.collection.insertOne({ vendedorId: vendedor, productoId: reserva._id, estado: 'confirmada' });
  for (const q of ['sku-1', 'SKU-1']) {
    const r = await service.buscarDisponibles(vendedor, { q });
    assert.equal(r.articulos[0].codigo, 'SKU-1'); assert.equal(r.hayMas, true);
  }
  assert.equal((await service.buscarDisponibles(vendedor, { q: 'sku-1199' })).articulos[0].codigo, 'SKU-1199');
  for (const q of ['BLUSA NUMERO 1199', 'Blúsa número 1199', 'blu\u0301sa nu\u0301mero 1199', 'número 1199']) {
    assert.equal((await service.buscarDisponibles(vendedor, { q })).articulos[0].codigo, 'SKU-1199');
  }
  const categorias = await service.listarCategoriasDisponibles(vendedor);
  assert.deepEqual(categorias.categorias.map(c=>c.toLowerCase()), ['calzado','ropa deportiva']);
  const filtrada = await service.buscarDisponibles(vendedor,{q:'blusa',categoria:'RÓPA DEPORTIVA'});
  assert.equal(filtrada.articulos.length,5); assert.equal(filtrada.hayMas,true);
  assert.ok(filtrada.articulos.every(p=>p.categoria==='Ropa deportiva'));
  assert.equal((await service.buscarDisponibles(vendedor,{categoria:'deportiva'})).articulos.length,0);
  const siguienteCategoria = await service.buscarDisponibles(vendedor,{q:'blusa',categoria:'ropa deportiva',pagina:2});
  assert.ok(siguienteCategoria.articulos.every(p=>!filtrada.articulos.some(a=>String(a._id)===String(p._id))));
  const ids = new Set();
  for (let pagina = 1; ; pagina++) {
    const r = await service.buscarDisponibles(vendedor, { q: 'blusa numero 119', pagina });
    assert.ok(r.articulos.length <= 5);
    for (const item of r.articulos) {
      assert.equal(ids.has(String(item._id)), false); ids.add(String(item._id));
      assert.equal(item.disponibilidad, 'disponible');
      assert.equal(item.unidadesDisponibles, 1);
      assert.equal(item.vendedorId, undefined);
    }
    if (!r.hayMas) break;
  }
  assert.equal(ids.size, 11);
  const primera = await service.buscarDisponibles(vendedor, { q: 'blusa' });
  assert.equal(primera.articulos.length, 5);
  assert.equal(primera.hayMas, true);
  const ultima = await service.buscarDisponibles(vendedor, { q: 'blusa', pagina: 241 });
  assert.equal(ultima.articulos.length, 1);
  assert.equal(ultima.hayMas, false);
  assert.equal(primera.articulos.some(p => String(p._id) === String(ultima.articulos[0]._id)), false);
  for (const q of ['AJENO', 'INACTIVO', 'ASIGNADO', 'RESERVADO', 'LEGADO', '.*']) {
    assert.equal((await service.buscarDisponibles(vendedor, { q })).articulos.length, 0);
  }
});

test('categorias: metadatos deduplicados sin filtrar tiendas en el cliente', async t => {
  t.mock.method(repository,'listarCategoriasDisponibles',async vendedor=>{assert.equal(vendedor,'tienda'); return [{categoria:' Ropa '},{categoria:'RÓPA'},{categoria:'Calzado'},{categoria:'  '}];});
  assert.deepEqual((await service.listarCategoriasDisponibles('tienda')).categorias.map(c=>c.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()),['calzado','ropa']);
});
