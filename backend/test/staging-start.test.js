const { test } = require('node:test');
const assert = require('node:assert/strict');
const { configuration } = require('../src/scripts/iniciarStaging');
const mongo = { MIO_DB_INIT_DATABASE:'mio_staging', MIO_DB_INIT_HOST:'synthetic.mongodb.net',
  MIO_DB_INIT_URI:'mongodb+srv://fake:fake@synthetic.mongodb.net/mio_staging?retryWrites=true&w=majority' };
const brevo = { BREVO_API_KEY:'synthetic-key', MAIL_FROM:'staging@example.com', BREVO_CLICK_TRACKING_DISABLED:'false' };
const storage = { SUPABASE_STAGING_PROJECT_REF:'abcdefghijklmnopqrst', SUPABASE_URL:'https://abcdefghijklmnopqrst.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY:'sb_secret_SYNTHETIC_ONLY_FOR_UNIT_TESTS', SUPABASE_COMPROBANTES_BUCKET:'comprobantes' };
test('staging reutiliza solo campos permitidos, no altera archivos/objetos y apaga experimentos', () => {
  const before = JSON.stringify([mongo,brevo,storage]);
  const result = configuration({ ...mongo, MIO_DEV_PROFILE:'foreign', COMMERCE_ENABLED:'true' },brevo,storage);
  assert.equal(result.MONGO_URI,mongo.MIO_DB_INIT_URI); assert.equal(result.NODE_ENV,'test');
  assert.equal(result.COMMERCE_ENABLED,'false'); assert.equal(result.BREVO_CLICK_TRACKING_DISABLED,'true');
  assert.equal(result.MIO_DEV_PROFILE,undefined); assert.equal(result.MAIL_TEST_TO,undefined);
  assert.equal(result.APP_URL,'http://localhost:4200');
  assert.ok(Object.values(require('../src/config/experimentalFlags').experimentalFlags(result)).every(v=>v===false||v==='off'));
  assert.equal(JSON.stringify([mongo,brevo,storage]),before);
});
test('rechaza la nueva producción y discrepancias de host antes de conectar', () => {
  assert.throws(()=>configuration({ ...mongo, MIO_DB_INIT_DATABASE:'mio_prod_v2',
    MIO_DB_INIT_URI:mongo.MIO_DB_INIT_URI.replace('/mio_staging','/mio_prod_v2') },brevo,storage));
  assert.throws(()=>configuration({ ...mongo,MIO_DB_INIT_HOST:'other.mongodb.net' },brevo,storage));
});
test('rechaza configuración inválida de proveedores sin cargar SDK ni transportes', () => {
  assert.throws(()=>configuration(mongo,{ ...brevo,BREVO_API_KEY:'' },storage));
  assert.throws(()=>configuration(mongo,brevo,{ ...storage,SUPABASE_COMPROBANTES_BUCKET:'public' }));
  assert.equal(Object.keys(require.cache).some(p=>/[\\/](mongoose|nodemailer|@supabase)[\\/]|[\\/]expressApp\.js$/.test(p)),false);
});
