// Perfil del despliegue existente. No habilita comercio ni cambia destinos por defecto.
const WEB = 'https://mio-web.onrender.com';
const API = 'https://mio-api-ahq2.onrender.com';
const fail = () => { throw new Error('Configuración beta Render inválida'); };
function allowedEmails(env = process.env) {
  const values = typeof env.MIO_BETA_ALLOWED_EMAILS === 'string' ? env.MIO_BETA_ALLOWED_EMAILS.split(',').map(v => v.trim().toLowerCase()) : [];
  if (!values.length || values.length > 100 || values.some(v => !require('./correoConfig').validoEmail(v) || v.includes('*'))) fail();
  return values;
}
function accountAllowed(user, env = process.env) {
  if (!env.MIO_BETA_PROFILE) return true;
  if (env.MIO_BETA_PROFILE !== 'render-sandbox' || !user) return false;
  try {
    const emails = allowedEmails(env);
    // La identidad externa además se comprueba contra el Sandbox en cada sesión.
    if (user.authenticationMode === 'external') return ['cliente','vendedor'].includes(user.rol) &&
      require('../services/accountRoles').roles(user).every(r => r === user.rol);
    return typeof user.email === 'string' && emails.includes(user.email.trim().toLowerCase());
  } catch { return false; }
}
const identityScope = (env = process.env) => env.MIO_BETA_PROFILE
  ? { proveedor: 'tiktok', namespace: env.TIKTOK_CLIENT_KEY || '__sandbox_not_configured__' } : {};
function configuration(env = process.env, now = Date.now()) {
  if (env.MIO_BETA_PROFILE !== 'render-sandbox' || env.NODE_ENV !== 'production' ||
      env.MIO_DEV_PROFILE || env.MIO_STAGING_PROFILE || env.APP_URL !== WEB || env.CORS_ORIGINS !== WEB ||
      !['false','true'].includes(env.COMMERCE_ENABLED) || env.ACCOUNT_ROLE_SWITCHING_ENABLED !== 'false' ||
      env.RESERVAS_PRUEBA_HABILITADAS !== 'false' || env.TRUST_PROXY_HOPS !== '1' ||
      Object.values(require('./experimentalFlags').experimentalFlags(env)).some(v => v !== false && v !== 'off')) fail();
  allowedEmails(env); // No habilitación comercial sin participantes explícitos.
  require('./liveObservationConfig').configuration(env, now);
  let uri;
  try { uri = new URL(env.MONGO_URI); } catch { fail(); }
  if (uri.protocol !== 'mongodb+srv:' || !uri.username || !uri.password || uri.port || uri.hash ||
      !/^[a-z0-9.-]+\.mongodb\.net$/.test(uri.hostname) || uri.hostname !== env.MIO_BETA_DB_HOST ||
      uri.pathname !== '/mio_staging' || [...uri.searchParams.keys()].some(k => !['retryWrites','w','appName','authSource'].includes(k)) ||
      uri.searchParams.get('retryWrites') !== 'true' || uri.searchParams.get('w') !== 'majority' ||
      typeof env.JWT_SECRET !== 'string' || env.JWT_SECRET.length < 48 || /[\s\x00-\x1f\x7f]/.test(env.JWT_SECRET)) fail();
  if (env.EMAIL_PROVIDER !== 'brevo') fail();
  require('./correoConfig').configuracion(env);
  require('./recuperacionConfig').expiracionMinutos(env);
  require('./verificacionConfig').horas(env);
  if (require('./verificacionConfig').modoHistorico(env) !== 'off') fail();
  let storage;
  try { storage = new URL(env.SUPABASE_URL); } catch { fail(); }
  if (storage.protocol !== 'https:' || !/^[a-z0-9]+\.supabase\.co$/.test(storage.hostname) ||
      storage.username || storage.password || storage.pathname !== '/' || storage.search || storage.hash || storage.port ||
      !env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_COMPROBANTES_BUCKET !== 'comprobantes') fail();
  if (!['false','true'].includes(env.TIKTOK_SANDBOX_LOGIN_ENABLED ?? 'false')) fail();
  let oauth = null;
  if (env.TIKTOK_SANDBOX_LOGIN_ENABLED === 'true') {
    if (env.TIKTOK_SANDBOX_CONFIRMED !== 'true' || env.TIKTOK_TARGET_USER_CONFIRMED !== 'true' ||
        env.TIKTOK_REDIRECT_URI !== API + '/auth/tiktok/callback' ||
        !/^\d{13}$/.test(env.MIO_OAUTH_UNTIL || '') ||
        +env.MIO_OAUTH_UNTIL > now + 24 * 3600000 + 60000) fail();
    for (const key of ['TIKTOK_CLIENT_KEY','TIKTOK_CLIENT_SECRET','TIKTOK_DEVELOPER_NAMESPACE']) {
      if (typeof env[key] !== 'string' || !env[key] || env[key].length > 512 || /[\s\x00-\x1f\x7f]/.test(env[key]) || /PLACEHOLDER|COMPLETAR/.test(env[key])) fail();
    }
    oauth = { clientKey: env.TIKTOK_CLIENT_KEY, clientSecret: env.TIKTOK_CLIENT_SECRET,
      developer: env.TIKTOK_DEVELOPER_NAMESPACE, redirectUri: env.TIKTOK_REDIRECT_URI,
      publicOrigin: API, localOrigin: WEB, until: +env.MIO_OAUTH_UNTIL };
  }
  return { database: 'mio_staging', host: uri.hostname, oauth };
}
function enabled(config, env = process.env, now = Date.now()) {
  try {
    const latest = configuration(env, now);
    return !!config?.oauth && !!latest.oauth && config.oauth.until > now && latest.host === config.host &&
      Object.keys(config.oauth).every(k => latest.oauth[k] === config.oauth[k]);
  } catch { return false; }
}
async function verifyDatabase(connection, config) {
  if (connection.name !== config.database) throw Object.assign(new Error(), { code: 'DATABASE_MISMATCH' });
  const hello = await connection.db.admin().command({ hello: 1 });
  if (!hello.setName && hello.msg !== 'isdbgrid') throw Object.assign(new Error(), { code: 'TRANSACTIONS_UNAVAILABLE' });
  const fs = require('node:fs'), path = require('node:path');
  const directory = path.join(__dirname, '../models');
  const { verifyIndexes } = require('../scripts/inicializarMongo');
  for (const file of fs.readdirSync(directory).filter(f => f.endsWith('.js')).sort()) {
    const model = require(path.join(directory, file));
    try { await verifyIndexes({ schema: model.schema, collection: connection.db.collection(model.collection.name) }); }
    catch (error) {
      throw Object.assign(new Error(), { code: error.code === 26 ? 'COLLECTION_MISSING' :
        error.code === 'INDEX_VERIFICATION_FAILED' ? error.code : 'INDEX_READ_FAILED',
        collection: model.collection.name, index: error.code === 'INDEX_VERIFICATION_FAILED' ? error.index : undefined });
    }
  }
  const legacy = (await connection.db.collection('usuarios').indexes()).find(i =>
    i.unique && JSON.stringify(i.key) === '{"email":1}' && !i.partialFilterExpression);
  if (legacy) throw Object.assign(new Error(), { code: 'LEGACY_EMAIL_INDEX', collection: 'usuarios', index: legacy.name });
}
function startupDiagnostic(error, phase) {
  const codes = ['DATABASE_MISMATCH','TRANSACTIONS_UNAVAILABLE','COLLECTION_MISSING',
    'INDEX_VERIFICATION_FAILED','INDEX_READ_FAILED','LEGACY_EMAIL_INDEX'];
  const result = { phase, code: codes.includes(error?.code) ? error.code : 'STARTUP_OPERATION_FAILED' };
  // Únicamente metadatos técnicos acotados; nunca mensaje, stack, URI ni causa del driver.
  if (codes.includes(error?.code)) for (const key of ['collection','index'])
    if (typeof error?.[key] === 'string' && /^[a-zA-Z0-9_.$-]{1,180}$/.test(error[key])) result[key] = error[key];
  return result;
}
module.exports = { configuration, enabled, verifyDatabase, startupDiagnostic, WEB, API, allowedEmails, accountAllowed, identityScope };
