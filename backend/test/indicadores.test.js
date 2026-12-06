const { test } = require('node:test');
const assert = require('node:assert/strict');
const policy = require('../src/services/metricasPolicy');
const service = require('../src/services/resumenService');
const repo = require('../src/repositories/resumenRepository');

test('importes y estados: cantidades, pagos, entregas, cancelados y ausencia de ventas', () => {
  const pedidos = [
    { cantidad: 2, precio: 125.5, estadoPago: 'pagado', estadoEntrega: 'pendiente' },
    { cantidad: 1, precio: 49, estadoPago: 'pendiente', estadoEntrega: 'entregado' },
    { cantidad: 5, precio: 1000, estadoPago: 'pagado', canceladoEn: new Date() },
  ];
  const resumen = policy.construirResumen('todos', 'Tienda', pedidos);
  assert.equal(resumen.totalVendido, 300);
  assert.equal(resumen.totalPagado, 251);
  assert.equal(resumen.totalPendientePago, 49);
  assert.equal(resumen.pedidosPendientesPago, 1);
  assert.equal(resumen.totalPedidos, 2);
  assert.equal(resumen.porcentajeCobrado, 84);
  assert.equal(resumen.porcentajeEntregado, 50);
  assert.equal(resumen.ticketPromedio, 150);
  assert.equal(resumen.modalidadesEntrega.entregados, 1);
  assert.equal(resumen.modalidadesEntrega.sinProgramar, 1);
  assert.equal(resumen.matrizOperativa.pagadosPorEntregar.pedidos, 1);
  assert.equal(resumen.matrizOperativa.entregadosPorCobrar.pedidos, 1);
  const vacio = policy.construirResumen('', '', []);
  assert.equal(vacio.ticketPromedio, 0);
  assert.equal(vacio.porcentajeCobrado, 0);
  const original = { cantidad: 2, precio: 5, totalImporte: 999 };
  assert.equal(policy.presentarPedido(original).totalImporte, 10);
  assert.equal(original.totalImporte, 999);
});

test('indicadores: venta directa, lives sin ventas, períodos locales, rankings y aislamiento de vendedor', async t => {
  const vendedorId = '507f1f77bcf86cd799439011';
  const fin = '2026-11-23T06:00:00.000Z'; // Medianoche de Honduras, fin exclusivo.
  const pedidos = [
    { cantidad: 2, precio: 100, liveId: 'l1', clienteId: 'c1', producto: 'Blusa', estadoPago: 'pagado', createdAt: '2026-11-22T06:00:00Z' },
    { cantidad: 1, precio: 50, liveId: null, clienteId: 'c2', producto: 'Bolsa', estadoPago: 'pendiente', createdAt: '2026-11-23T05:59:59Z' },
    { cantidad: 1, precio: 40, liveId: 'l1', clienteId: 'c1', producto: 'Blusa', estadoPago: 'pendiente', createdAt: '2026-11-21T06:00:00Z' },
    { cantidad: 1, precio: 1000, liveId: 'l1', clienteId: 'c2', producto: 'Cancelada', canceladoEn: new Date(), createdAt: '2026-11-22T10:00:00Z' },
  ];
  t.mock.method(repo, 'listarTodosPedidosPorVendedor', async id => { assert.equal(id, vendedorId); return pedidos; });
  t.mock.method(repo, 'listarLivesPorVendedor', async id => { assert.equal(id, vendedorId); return [{ _id: 'l1', nombre: 'Live' }, { _id: 'l2', nombre: 'Sin ventas' }]; });
  const datos = await service.obtenerIndicadores(vendedorId, fin);
  assert.equal(datos.resumen.totalVendido, 290);
  assert.equal(datos.balances.hoy.total, 250);
  assert.equal(datos.balances.hoy.cantidad, 2);
  assert.equal(datos.balances.hoy.variacion, 525);
  assert.equal(datos.balances.semana.total, 290);
  assert.equal(datos.comparativa[0].totalVendido, 240);
  assert.equal(datos.comparativa[1].totalVendido, 0);
  assert.equal(datos.topLiveId, 'l1');
  assert.equal(datos.topClienteId, 'c1');
  assert.equal(datos.topArticulo, 'Blusa');
  await assert.rejects(service.obtenerIndicadores(vendedorId, 'inválido'), { status: 400 });
});

test('HTTP indicadores: requiere sesión y vendedor; usa identidad del servidor y no parámetros de otra tienda', async t => {
  const User = require('../src/models/users');
  const Sesion = require('../src/models/sesion');
  const jwt = require('jsonwebtoken');
  const app = require('../src/expressApp');
  const id = '507f1f77bcf86cd799439011', sid = '507f1f77bcf86cd799439012';
  let rol = 'vendedor';
  process.env.JWT_SECRET = 'solo-prueba-indicadores';
  t.mock.method(User, 'findById', async () => ({ _id: id, rol, estado: 'activo' }));
  t.mock.method(Sesion, 'findOne', async () => true);
  t.mock.method(repo, 'listarTodosPedidosPorVendedor', async vendedor => { assert.equal(vendedor, id); return []; });
  t.mock.method(repo, 'listarLivesPorVendedor', async vendedor => { assert.equal(vendedor, id); return []; });
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(() => { server.closeAllConnections(); server.close(); });
  const token = jwt.sign({ id, sid }, process.env.JWT_SECRET);
  const url = `http://127.0.0.1:${server.address().port}/api/resumen/indicadores?finDia=2026-11-23T06:00:00Z&vendedorId=ajeno`;
  assert.equal((await fetch(url)).status, 401);
  for (rol of ['cliente', 'admin']) assert.equal((await fetch(url, { headers: { Authorization: 'Bearer ' + token } })).status, 403);
  rol = 'vendedor';
  const res = await fetch(url, { headers: { Authorization: 'Bearer ' + token } });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.equal((await res.json()).resumen.totalVendido, 0);
});
