// Arranque explícito local de staging. No carga .env ni modifica el perfil DEV.
const fs = require('node:fs');
const path = require('node:path');
const { parseEnv } = require('node:util');
const { randomBytes } = require('node:crypto');
const root = path.resolve(__dirname, '../../..');
function configuration(mongo, brevo, storage) {
  const base = { NODE_ENV: 'test', COMMERCE_ENABLED: 'false' };
  require('./inicializarMongo').configuration({ ...base,
    MIO_DB_INIT_DATABASE: mongo.MIO_DB_INIT_DATABASE, MIO_DB_INIT_HOST: mongo.MIO_DB_INIT_HOST,
    MIO_DB_INIT_URI: mongo.MIO_DB_INIT_URI }, ['--initialize', 'mio_staging']);
  require('./probarStorageSupabase').configuration({ ...base,
    SUPABASE_STAGING_PROJECT_REF: storage.SUPABASE_STAGING_PROJECT_REF,
    SUPABASE_URL: storage.SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY: storage.SUPABASE_SERVICE_ROLE_KEY,
    SUPABASE_COMPROBANTES_BUCKET: storage.SUPABASE_COMPROBANTES_BUCKET }, ['--run-staging']);
  const env = { ...base, PORT: '3000', APP_URL: 'http://localhost:4200', CORS_ORIGINS: 'http://localhost:4200',
    TRUST_PROXY_HOPS: '0', MONGO_URI: mongo.MIO_DB_INIT_URI,
    EMAIL_PROVIDER: 'brevo', BREVO_API_KEY: brevo.BREVO_API_KEY, MAIL_FROM: brevo.MAIL_FROM,
    BREVO_CLICK_TRACKING_DISABLED: 'true',
    SUPABASE_URL: storage.SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY: storage.SUPABASE_SERVICE_ROLE_KEY,
    SUPABASE_COMPROBANTES_BUCKET: storage.SUPABASE_COMPROBANTES_BUCKET,
    ACCOUNT_ROLE_SWITCHING_ENABLED: 'false', LIVE_CAPTURE_MODE: 'off',
    LIVE_PURCHASE_DETECTION_ENABLED: 'false', BUYER_TIKTOK_LOGIN_ENABLED: 'false',
    BUYER_LINKING_MODE: 'off', BUYER_CART_ENABLED: 'false', LIVE_CATALOG_POLICY_ENABLED: 'false',
    RESERVAS_PRUEBA_HABILITADAS: 'false', RESERVAS_PRUEBA_VENDEDORES: '',
    EMAIL_VERIFICATION_LEGACY_MODE: 'off', EMAIL_VERIFICATION_TTL_HOURS: '24', RECOVERY_TOKEN_TTL_MINUTES: '30' };
  require('../config/correoConfig').configuracion(env);
  return env;
}
function privateConfiguration() {
  const read = name => parseEnv(fs.readFileSync(path.join(root, '.local', name), 'utf8'));
  return configuration(read('mongo-staging-init.env'), read('brevo-test.env'), read('supabase-staging.env'));
}
async function start() {
  if (process.argv.length !== 3 || process.argv[2] !== '--start-staging') throw Error('Argumento requerido');
  const env = privateConfiguration(); // Validar antes de importar aplicación o conectar.
  // Lista cerrada: no heredar credenciales, destinos ni flags del entorno del operador.
  const system = new Set(['SYSTEMROOT','WINDIR','PATH','TEMP','TMP','USERPROFILE','LOCALAPPDATA','APPDATA','COMSPEC','PATHEXT','HOME']);
  for (const key of Object.keys(process.env)) if (!system.has(key.toUpperCase())) delete process.env[key];
  Object.assign(process.env, env);
  const jwtFile = path.join(root, '.local', 'staging-jwt.key');
  try { fs.writeFileSync(jwtFile, randomBytes(48).toString('hex'), { flag: 'wx', mode: 0o600 }); }
  catch (error) { if (error.code !== 'EEXIST') throw error; }
  const jwt = fs.readFileSync(jwtFile, 'utf8');
  if (!/^[a-f0-9]{96}$/.test(jwt)) throw Error('Secreto local inválido');
  process.env.JWT_SECRET = jwt;
  const mongoose = require('mongoose');
  const app = require('../expressApp');
  try {
    await mongoose.connect(env.MONGO_URI, { autoIndex: false, autoCreate: false,
      serverSelectionTimeoutMS: 10000, socketTimeoutMS: 15000 });
    if (mongoose.connection.name !== 'mio_staging') throw Error('Base distinta');
    const server = await new Promise((resolve, reject) => {
      const listener = app.listen(3000, '127.0.0.1', () => resolve(listener)); listener.once('error', reject);
    });
    const stop = () => server.close(() => mongoose.disconnect().finally(() => process.exit(0)));
    process.once('SIGINT', stop); process.once('SIGTERM', stop);
    console.log('MIO STAGING: API http://localhost:3000; interfaz http://localhost:4200; comercio y experimentos apagados.');
  } catch { await mongoose.disconnect(); throw Error('Arranque no completado'); }
}
if (require.main === module) start().catch(() => {
  console.error('STAGING_START_FAILED: revisar configuración privada, acceso Atlas y puerto 3000.'); process.exitCode = 1;
});
module.exports = { configuration };
