const { test } = require('node:test');
const assert = require('node:assert/strict');
const { validarPlanEntrega } = require('../src/services/entregaPolicy');
const repository = require('../src/repositories/pedidoRepository');
const service = require('../src/services/pedidoService');
const Pedido = require('../src/models/pedidos');

const id = '507f1f77bcf86cd799439011';
const vendedor = '507f1f77bcf86cd799439012';
const plan = { tipo: 'zona_comun', lugar: '  Entrada del centro comercial  ', fecha: '2026-11-25' };

test('entrega exige modalidad, lugar concreto y día real sin desplazar la fecha', () => {
  assert.deepEqual(validarPlanEntrega(plan), { ...plan, lugar: plan.lugar.trim() });
  for (const cambio of [null, {}, { ...plan, tipo: 'casa' }, { ...plan, lugar: ' ' }, { ...plan, lugar: 'a'.repeat(201) },
    { ...plan, fecha: '2026-02-30' }, { ...plan, fecha: '2026-13-01' }, { ...plan, fecha: '2026-11-25T00:00:00Z' }]) {
    assert.throws(() => validarPlanEntrega(cambio), { status: 400 });
  }
  assert.equal(validarPlanEntrega({ ...plan, tipo: 'local', fecha: '2028-02-29' }).fecha, '2028-02-29');
});

test('programación y confirmación aíslan tienda, conservan pago y admiten pedidos de comprobantes', async t => {
  let actual = { _id: id, vendedorId: vendedor, estadoEntrega: 'pendiente', estadoPago: 'pendiente', reservaSolicitudId: id };
  t.mock.method(repository, 'buscarPorIdYVendedor', async (pedidoId, tienda) => pedidoId === id && tienda === vendedor ? actual : null);
  const actualizar = t.mock.method(repository, 'actualizarPorIdYVendedor', async (pedidoId, tienda, datos) => {
    assert.equal(tienda, vendedor);
    assert.equal(pedidoId, id);
    assert.equal(datos.estadoPago, undefined);
    actual = { ...actual, ...datos };
    return actual;
  });
  await assert.rejects(service.actualizarEntregaPedido(id, 'entregado', vendedor), { status: 400 });
  await assert.rejects(service.actualizarEntregaPedido(id, undefined, id, plan), { status: 404 });
  assert.equal(actualizar.mock.callCount(), 0);
  const programado = await service.actualizarEntregaPedido(id, undefined, vendedor, plan);
  assert.equal(programado.estadoEntrega, 'pendiente');
  assert.equal(programado.planEntrega.fecha, plan.fecha);
  const entregado = await service.actualizarEntregaPedido(id, 'entregado', vendedor);
  assert.equal(entregado.estadoEntrega, 'entregado');
  assert.equal(entregado.estadoPago, 'pendiente');
  await assert.rejects(service.actualizarEntregaPedido(id, undefined, vendedor, plan), { status: 409 });
  await service.actualizarEntregaPedido(id, 'pendiente', vendedor);
  await service.actualizarEntregaPedido(id, undefined, vendedor, { ...plan, tipo: 'local' });
  assert.equal(actual.planEntrega.tipo, 'local');
});

test('crear/editar no permite saltarse la programación; documentos históricos conservan compatibilidad', async t => {
  await assert.rejects(service.crearPedido({ estadoEntrega: 'entregado' }, vendedor), { status: 400 });
  t.mock.method(repository, 'buscarPorIdYVendedor', async () => ({ _id: id, estadoEntrega: 'pendiente' }));
  await assert.rejects(service.actualizarPedido(id, { estadoEntrega: 'entregado' }, vendedor), { status: 400 });
  const historico = new Pedido({ clienteId: id, vendedorId: vendedor, producto: 'Blusa', precio: 200, estadoEntrega: 'entregado' });
  assert.equal(historico.validateSync(), undefined);
  assert.equal(historico.planEntrega, undefined);
  historico.planEntrega = validarPlanEntrega(plan);
  assert.equal(historico.validateSync(), undefined);
  assert.equal(historico.toObject().planEntrega.fecha, plan.fecha);
});

test('modalidades local, punto en común y encomienda validan campos específicos, fecha opcional en local y notificación con pago pendiente o pagado', async t => {
  const planLocal = validarPlanEntrega({
    tipo: 'local',
    lugar: '  Col. Palmira, Calle República de Argentina  ',
    fecha: '2026-11-28',
    googleMapsUrl: ' https://maps.google.com/?q=14.09,-87.19 ',
    fotoLocalUrl: ' https://example.com/local.jpg ',
    horario: ' 9:00 AM - 5:00 PM ',
    instrucciones: ' Segundo nivel, local 4 '
  });
  assert.equal(planLocal.tipo, 'local');
  assert.equal(planLocal.googleMapsUrl, 'https://maps.google.com/?q=14.09,-87.19');
  assert.equal(planLocal.fotoLocalUrl, 'https://example.com/local.jpg');

  // Local propio admite horario habitual sin fecha fija obligatoria
  const planLocalSinFecha = validarPlanEntrega({
    tipo: 'local',
    lugar: 'Bloque C, casa 12',
    horario: 'Sábado de 1:00 PM a 4:00 PM'
  }, { exigirCompleto: true });
  assert.equal(planLocalSinFecha.tipo, 'local');
  assert.equal(planLocalSinFecha.fecha, undefined);

  // Punto en común y encomienda siguen exigiendo fecha válida
  assert.throws(() => validarPlanEntrega({
    tipo: 'punto_comun',
    lugar: 'Mall Multiplaza'
  }), { status: 400 });

  const planPuntoComun = validarPlanEntrega({
    tipo: 'punto_comun',
    lugar: 'Mall Multiplaza, frente a la fuente',
    fecha: '2026-11-29',
    googleMapsUrl: 'https://maps.app.goo.gl/ejemplo',
    horario: '2:00 PM a 4:00 PM',
    instrucciones: 'Estaremos con bolsas identificadas'
  });
  assert.equal(planPuntoComun.tipo, 'punto_comun');
  assert.equal(planPuntoComun.horario, '2:00 PM a 4:00 PM');

  // Encomienda exige empresaEnvio y valida costoEnvio y estadoCobroEnvio
  assert.throws(() => validarPlanEntrega({
    tipo: 'encomienda',
    lugar: 'San Pedro Sula, Bo. Guamilito',
    fecha: '2026-11-30'
  }), { status: 400 });

  assert.throws(() => validarPlanEntrega({
    tipo: 'encomienda',
    lugar: 'San Pedro Sula',
    fecha: '2026-11-30',
    empresaEnvio: 'Cargo Expreso',
    costoEnvio: -10
  }), { status: 400 });

  const planEncomienda = validarPlanEntrega({
    tipo: 'encomienda',
    lugar: 'San Pedro Sula, Bo. Guamilito',
    fecha: '2026-11-30',
    empresaEnvio: ' Cargo Expreso ',
    costoEnvio: '120',
    estadoCobroEnvio: 'por_cobrar',
    numeroGuia: ' CE-998877 '
  });
  assert.equal(planEncomienda.empresaEnvio, 'Cargo Expreso');
  assert.equal(planEncomienda.costoEnvio, 120);
  assert.equal(planEncomienda.estadoCobroEnvio, 'por_cobrar');
  assert.equal(planEncomienda.numeroGuia, 'CE-998877');

  // Notificación directa al cliente permite pago pendiente (cobro contra entrega) y exige cliente asociado
  let pedidoActual = {
    _id: id,
    vendedorId: vendedor,
    clienteId: id,
    estadoEntrega: 'pendiente',
    estadoPago: 'pendiente',
    planEntrega: planPuntoComun
  };
  t.mock.method(repository, 'buscarPorIdYVendedor', async (pedidoId, tienda) =>
    pedidoId === id && tienda === vendedor ? pedidoActual : null
  );
  t.mock.method(repository, 'actualizarPorIdYVendedor', async (pedidoId, tienda, datos) => {
    pedidoActual = { ...pedidoActual, ...datos };
    return pedidoActual;
  });

  const notificadoPendiente = await service.actualizarEntregaPedido(id, undefined, vendedor, undefined, { notificadoCliente: true });
  assert.ok(notificadoPendiente.planEntrega.notificadoEn);

  // Programación y confirmación por lote / bolsa
  const lote = await service.programarEntregaLote([id], planPuntoComun, vendedor, { notificarPedidoIds: [id] });
  assert.equal(lote.length, 1);
  assert.equal(lote[0].planEntrega.tipo, 'punto_comun');
  assert.ok(lote[0].planEntrega.notificadoEn);

  const loteEntregado = await service.programarEntregaLote([id], undefined, vendedor, { estadoEntrega: 'entregado' });
  assert.equal(loteEntregado[0].estadoEntrega, 'entregado');

  // Selección solo como estatus (modalidad sin gestionar detalles todavía)
  assert.deepEqual(
    validarPlanEntrega({ tipo: 'encomienda', soloModalidad: true }),
    { tipo: 'encomienda', soloModalidad: true }
  );
  assert.deepEqual(
    validarPlanEntrega({ tipo: 'punto_comun', soloModalidad: true }),
    { tipo: 'punto_comun', soloModalidad: true }
  );
  assert.throws(
    () => validarPlanEntrega({ tipo: 'local', soloModalidad: true }),
    { status: 400 }
  );
  assert.throws(
    () => validarPlanEntrega({ tipo: 'encomienda', soloModalidad: true }, { exigirCompleto: true }),
    { status: 400 }
  );
});
