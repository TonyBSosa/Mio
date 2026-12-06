const { test } = require('node:test');
const assert = require('node:assert/strict');
const sharp = require('sharp');
const { run } = require('../src/scripts/probarStorageSupabase');
const ref = 'abcdefghijklmnopqrst';
const key = 'sb_secret_SYNTHETIC_ONLY_FOR_UNIT_TESTS';
function fixture(t, faults = {}) {
  const vars = { NODE_ENV: 'test', COMMERCE_ENABLED: 'false', SUPABASE_STAGING_PROJECT_REF: ref,
    SUPABASE_URL: 'https://' + ref + '.supabase.co', SUPABASE_SERVICE_ROLE_KEY: key,
    SUPABASE_COMPROBANTES_BUCKET: 'comprobantes', MONGO_URI: '', JWT_SECRET: '', MIO_DEV_PROFILE: '' };
  for (const [name, value] of Object.entries(vars)) {
    const previous = process.env[name]; process.env[name] = value;
    t.after(() => { if (previous === undefined) delete process.env[name]; else process.env[name] = previous; });
  }
  const state = { now: 0, objects: new Map(), tokens: new Map(), calls: [], logs: [], waits: [] };
  let sequence = 0;
  const json = (value, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } });
  t.mock.method(globalThis, 'fetch', async (input, options = {}) => {
    const url = new URL(String(input)), method = options.method || 'GET';
    assert.equal(url.origin, vars.SUPABASE_URL, 'No permitir destinos externos a la fixture');
    state.calls.push({ path: url.pathname, method });
    if (url.pathname.startsWith('/storage/v1/bucket/')) {
      if (!url.pathname.endsWith('/comprobantes')) return json({ message: 'Synthetic missing bucket' }, 404);
      return json({ id: 'comprobantes', public: faults.publicBucket === true });
    }
    if (method === 'POST' && url.pathname.startsWith('/storage/v1/object/list/')) {
      const body = JSON.parse(options.body);
      return json([...state.objects.keys()].filter(p => p.startsWith(body.prefix + '/'))
        .map(p => ({ name: p.slice(p.lastIndexOf('/') + 1) })));
    }
    if (method === 'POST' && url.pathname.startsWith('/storage/v1/object/sign/')) {
      const path = url.pathname.split('/comprobantes/')[1];
      assert.ok(state.objects.has(path));
      assert.equal(JSON.parse(options.body).expiresIn, 60);
      const token = 'SYNTHETIC_SIGNED_TOKEN_' + ++sequence;
      state.tokens.set(token, { path, expires: state.now + 60000 });
      return json({ signedURL: '/object/sign/comprobantes/' + path + '?token=' + token });
    }
    if (method === 'GET' && url.pathname.startsWith('/storage/v1/object/public/')) {
      assert.equal(new Headers(options.headers).has('apikey'), false);
      return faults.publicAccess ? new Response('public', { status: 200 }) : json({ message: 'private' }, 404);
    }
    if (method === 'GET' && url.pathname.startsWith('/storage/v1/object/sign/')) {
      assert.equal(new Headers(options.headers).has('apikey'), false);
      assert.equal(options.redirect, 'error');
      assert.equal(options.cache, 'no-store');
      if (faults.timeout) throw new Error(key + ' SYNTHETIC_SIGNED_TOKEN_1 private-provider-message');
      const token = state.tokens.get(url.searchParams.get('token'));
      if (!token || (!faults.expiryBroken && state.now >= token.expires)) return json({ message: 'expired' }, 403);
      if (!state.objects.has(token.path)) return json({ message: 'missing' }, 404);
      return new Response(state.objects.get(token.path), { status: 200 });
    }
    if (method === 'POST' && url.pathname.startsWith('/storage/v1/object/comprobantes/')) {
      const path = url.pathname.split('/comprobantes/')[1];
      assert.match(path, /^[a-f0-9]{24}\/[a-f0-9]{24}\/[a-f0-9]{24}\.webp$/);
      assert.equal((await sharp(options.body).metadata()).format, 'webp');
      state.objects.set(path, Buffer.from(options.body));
      if (faults.uploadAmbiguous) throw new Error('upload response lost ' + key);
      return json({ Key: 'comprobantes/' + path });
    }
    if (method === 'DELETE' && url.pathname === '/storage/v1/object/comprobantes') {
      const paths = JSON.parse(options.body).prefixes;
      assert.equal(paths.length, 1); assert.ok(state.objects.has(paths[0]));
      if (faults.deleteError) return json({ message: key + ' delete failed' }, 503);
      state.objects.delete(paths[0]); return json([]);
    }
    assert.fail('Ruta inesperada (red bloqueada): ' + url.pathname);
  });
  state.options = { args: ['--run-staging'], log: value => state.logs.push(value), sleep: async ms => {
    state.waits.push(ms); state.now += ms;
  } };
  return state;
}
test('prueba completa por adaptador/SDK reales, red simulada, espera virtual y borrado confirmado', async t => {
  const state = fixture(t);
  const result = await run(state.options);
  assert.equal(result.status, 'PASSED', JSON.stringify(result));
  assert.equal(result.cleanup, 'DELETED');
  assert.deepEqual(result.checks, ['privacidad_y_carga', 'acceso_publico_rechazado', 'url_firmada_y_contenido',
    'url_vencida_rechazada', 'objeto_existe_con_url_nueva', 'error_controlado', 'eliminacion_confirmada']);
  assert.deepEqual(state.waits, [65000]); assert.equal(state.objects.size, 0);
  assert.equal(process.env.SUPABASE_COMPROBANTES_BUCKET, 'comprobantes');
  assert.ok(state.calls.some(c => c.path.includes('/bucket/mio-probe-missing-')));
  const output = JSON.stringify([state.logs, result]);
  assert.equal(output.includes(key), false); assert.doesNotMatch(output, /SYNTHETIC_SIGNED_TOKEN|private-provider-message/);
  assert.equal(Object.keys(require.cache).some(p => /[\\/]mongoose[\\/]|[\\/]expressApp\.js$|[\\/]comercioPolicy\.js$|[\\/]adapters\.cjs$/.test(p)), false);
});
test('guardas rechazan configuración/argumentos antes de cualquier solicitud', async t => {
  const state = fixture(t);
  const cases = [{ NODE_ENV: 'production' }, { COMMERCE_ENABLED: 'true' },
    { MONGO_URI: 'mongodb://synthetic.invalid/test' }, { JWT_SECRET: 'fixture-secret' }, { MIO_DEV_PROFILE: 'MIO-DEV-7.0' },
    { SUPABASE_URL: 'https://other-project.supabase.co' }, { SUPABASE_URL: 'https://' + ref + '.supabase.co/path' },
    { SUPABASE_COMPROBANTES_BUCKET: 'production' }, { SUPABASE_SERVICE_ROLE_KEY: 'sb_publishable_fixture' },
    { SUPABASE_STAGING_PROJECT_REF: 'REEMPLAZAR_REFERENCIA' }];
  for (const change of cases) {
    const old = Object.fromEntries(Object.keys(change).map(k => [k, process.env[k]]));
    Object.assign(process.env, change);
    const result = await run(state.options);
    assert.equal(result.status, 'FAILED'); assert.equal(result.error.codigo, 'CONFIG_INVALID');
    Object.assign(process.env, old);
  }
  for (const args of [[], ['--run-staging', 'arbitrary-image.png'], ['--send']]) {
    const result = await run({ ...state.options, args });
    assert.equal(result.error.codigo, 'CONFIG_INVALID');
  }
  assert.equal(state.calls.length, 0);
});
test('bucket público se rechaza antes de subir; nunca se modifica su privacidad', async t => {
  const state = fixture(t, { publicBucket: true });
  const result = await run(state.options);
  assert.equal(result.status, 'FAILED');
  assert.equal(state.objects.size, 0);
  assert.ok(state.calls.every(c => c.method === 'GET'));
});
test('acceso público inesperado falla y elimina el objeto ficticio', async t => {
  const state = fixture(t, { publicAccess: true });
  const result = await run(state.options);
  assert.equal(result.error.codigo, 'PUBLIC_ACCESSIBLE');
  assert.equal(result.cleanup, 'DELETED'); assert.equal(state.objects.size, 0);
});
test('no confundir un enlace todavía válido con vencimiento; limpiar también al fallar', async t => {
  const state = fixture(t, { expiryBroken: true });
  const result = await run(state.options);
  assert.equal(result.error.codigo, 'EXPIRY_NOT_ENFORCED');
  assert.equal(result.cleanup, 'DELETED');
});
test('timeout/error de red no acredita privacidad ni vencimiento y no revela respuestas', async t => {
  const state = fixture(t, { timeout: true });
  const result = await run(state.options);
  assert.equal(result.status, 'FAILED'); assert.equal(result.error.codigo, 'OPERATION_FAILED');
  assert.equal(result.cleanup, 'DELETED');
  assert.doesNotMatch(JSON.stringify([state.logs, result]), /sb_secret_|SYNTHETIC_SIGNED_TOKEN|private-provider-message/);
});
test('upload de resultado ambiguo intenta eliminar solo la clave de su ejecución', async t => {
  const state = fixture(t, { uploadAmbiguous: true });
  const result = await run(state.options);
  assert.equal(result.status, 'FAILED'); assert.equal(result.cleanup, 'DELETED');
  assert.equal(state.objects.size, 0);
});
test('fallo de eliminación queda pendiente con referencia sintética y sin credenciales', async t => {
  const state = fixture(t, { deleteError: true });
  const result = await run(state.options);
  assert.equal(result.status, 'FAILED'); assert.equal(result.cleanup, 'PENDING');
  assert.equal(result.error.codigo, 'CLEANUP_FAILED');
  assert.match(result.objeto_ficticio, /^[a-f0-9]{24}\/[a-f0-9]{24}\/[a-f0-9]{24}\.webp$/);
  assert.doesNotMatch(JSON.stringify(result), /sb_secret_|SYNTHETIC_SIGNED_TOKEN/);
});
test('interrupción durante la espera conserva la limpieza', async t => {
  const state = fixture(t), controller = new AbortController();
  const result = await run({ ...state.options, signal: controller.signal, sleep: async () => {
    controller.abort(); throw new Error('interrupted');
  } });
  assert.equal(result.error.codigo, 'CANCELLED'); assert.equal(result.cleanup, 'DELETED');
  assert.equal(state.objects.size, 0);
});
