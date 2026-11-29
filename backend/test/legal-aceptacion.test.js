const { test } = require('node:test');
const assert = require('node:assert/strict');
const User = require('../src/models/users');
const auth = require('../src/controllers/authController');
const verificacionService = require('../src/services/verificacionService');
const {
  TERMINOS_VERSION_ACTUAL,
  PRIVACIDAD_VERSION_ACTUAL,
  construirAceptacionLegal,
} = require('../src/config/legalConfig');

const respuestaSimulada = () => ({
  statusCode: 200,
  set() {
    return this;
  },
  status(codigo) {
    this.statusCode = codigo;
    return this;
  },
  json(cuerpo) {
    this.body = cuerpo;
    return this;
  },
});

test('aceptación legal en registro: rechaza valores falsos, registra versión e ignora manipulación de fecha', async (t) => {
  process.env.JWT_SECRET = 'secreto-pruebas-legal';
  t.mock.method(verificacionService, 'encolar', () => {});
  t.mock.method(User, 'findOne', async () => null);

  let documentoCreado = null;
  t.mock.method(User, 'create', async (data) => {
    const instancia = new User(data);
    await instancia.validate();
    documentoCreado = data;
    return { _id: '507f1f77bcf86cd799439099', ...data, estado: 'activo' };
  });

  // 1. Rechazo explícito cuando terminosAceptados no es true
  for (const valorInvalido of [false, 'true', 0, null, {}]) {
    const res = respuestaSimulada();
    await auth.registrar(
      {
        body: {
          nombre: 'Compradora Prueba',
          email: 'legal@example.invalid',
          password: 'Frase segura de prueba 2026',
          rol: 'cliente',
          terminosAceptados: valorInvalido,
        },
      },
      res,
    );
    assert.equal(res.statusCode, 400);
    assert.match(res.body.mensaje, /términos y condiciones/i);
  }
  assert.equal(documentoCreado, null);

  // 2. Registro con aceptación explícita guarda versiones validadas y fecha del servidor
  const resValida = respuestaSimulada();
  const fechaManipulada = '1999-01-01T00:00:00.000Z';
  await auth.registrar(
    {
      body: {
        nombre: 'Tienda Prueba',
        email: 'tienda-legal@example.invalid',
        password: 'Frase segura de prueba 2026',
        rol: 'vendedor',
        terminosAceptados: true,
        terminosVersion: '2026-11-28-borrador',
        privacidadVersion: '<script>invalido</script>',
        legalAcceptance: { acceptedAt: fechaManipulada, termsVersion: 'falsa' },
      },
    },
    resValida,
  );

  assert.equal(resValida.statusCode, 201);
  assert.ok(documentoCreado.legalAcceptance);
  assert.ok(documentoCreado.legalAcceptance.acceptedAt instanceof Date);
  assert.notEqual(documentoCreado.legalAcceptance.acceptedAt.toISOString(), fechaManipulada);
  assert.equal(documentoCreado.legalAcceptance.termsVersion, '2026-11-28-borrador');
  assert.equal(documentoCreado.legalAcceptance.privacyVersion, PRIVACIDAD_VERSION_ACTUAL);

  // 3. Usuarios históricos sin legalAcceptance conservan documento limpio sin defaults forzados
  const historico = new User({
    nombre: 'Usuario Histórico',
    email: 'historico@example.invalid',
    password: 'hash-existente-valido',
    rol: 'vendedor',
  });
  assert.equal(historico.legalAcceptance, undefined);
  assert.equal(construirAceptacionLegal({}), undefined);
  assert.equal(TERMINOS_VERSION_ACTUAL, '2026-11-28-borrador');
});
