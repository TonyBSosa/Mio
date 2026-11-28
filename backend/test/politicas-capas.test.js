const { test } = require('node:test');
const assert = require('node:assert/strict');
const policy = require('../src/services/verificacionPolicy');
const middleware = require('../src/middlewares/verificacionMiddleware');

test('verificación: conserva operaciones de pago/entrega y protege datos comerciales incluso con valores vacíos', t => {
  const anterior = process.env.EMAIL_VERIFICATION_LEGACY_MODE;
  t.after(() => anterior === undefined ? delete process.env.EMAIL_VERIFICATION_LEGACY_MODE : process.env.EMAIL_VERIFICATION_LEGACY_MODE = anterior);
  process.env.EMAIL_VERIFICATION_LEGACY_MODE = 'sensitive';
  const usuario = { emailVerifiedAt: null };
  const respuesta = () => ({ statusCode: 200, status(n) { this.statusCode = n; return this; }, json(body) { this.body = body; } });
  let pasa = false;
  middleware.pedidoSensible({ usuario, body: { estadoPago: 'pagado', estadoEntrega: 'pendiente' } }, respuesta(), () => { pasa = true; });
  assert.equal(pasa, true);
  for (const campo of ['clienteId', 'liveId', 'producto', 'productoId', 'cantidad', 'precio']) {
    for (const valor of [null, '', 0]) {
      const res = respuesta();
      middleware.pedidoSensible({ usuario, body: { [campo]: valor } }, res, () => assert.fail('No debe permitir cambio sensible'));
      assert.equal(res.statusCode, 403);
      assert.equal(res.body.codigo, 'EMAIL_VERIFICATION_REQUIRED');
    }
  }
  process.env.EMAIL_VERIFICATION_LEGACY_MODE = 'off';
  assert.equal(policy.requiereVerificacion(usuario), false);
  assert.equal(policy.requiereVerificacion({ ...usuario, emailVerificationRequired: true }), true);
  assert.equal(policy.requiereVerificacion({ emailVerifiedAt: new Date() }), false);
  process.env.EMAIL_VERIFICATION_LEGACY_MODE = 'invalido';
  const res = respuesta();
  middleware.sensible({ usuario }, res, () => assert.fail('Configuración inválida debe fallar cerrada'));
  assert.equal(res.statusCode, 503);
});

test('estado de verificación: distingue históricos y vencimiento en el límite sin exponer datos privados', () => {
  const ahora = new Date('2026-11-22T12:00:00Z');
  const estado = policy.estado({ emailVerifiedAt: null, emailVerificationRequired: true,
    registrationPendingUntil: ahora, password: 'privado', emailVerification: { hash: 'privado' } }, ahora);
  assert.equal(estado.registrationExpired, true);
  assert.equal(estado.legacy, false);
  assert.equal(estado.verified, false);
  assert.equal(JSON.stringify(estado).includes('privado'), false);
  assert.equal(policy.estado({ emailVerifiedAt: ahora }, ahora).legacy, true);
});

test('controladores comerciales no exponen mensajes internos al fallar persistencia', async t => {
  for (const [controlador, servicio, metodo, operacion] of [
    ['pedido', 'pedido', 'obtenerPedidos', 'listarPedidos'],
    ['producto', 'producto', 'obtenerProductos', 'listarProductos'],
    ['cliente', 'cliente', 'obtenerClientes', 'listarClientes'],
    ['live', 'live', 'obtenerLives', 'listarLives'],
    ['perfilVendedor', 'perfilVendedor', 'obtenerMiPerfil', 'obtenerMiPerfil'],
  ]) {
    t.mock.method(require(`../src/services/${servicio}Service`), operacion, async () => { throw new Error('mongodb://detalle-privado'); });
    const res = { status(n) { this.statusCode = n; return this; }, json(body) { this.body = body; } };
    await require(`../src/controllers/${controlador}Controller`)[metodo]({ usuario: { _id: 'vendedor' } }, res);
    assert.equal(res.statusCode, 500);
    assert.equal(JSON.stringify(res.body).includes('privado'), false);
    assert.equal('error' in res.body, false);
  }
});
