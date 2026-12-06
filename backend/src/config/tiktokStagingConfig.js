const fs = require('node:fs');
const path = require('node:path');
const { parseEnv } = require('node:util');
const { createHash } = require('node:crypto');
const filename = root => path.join(root, '.local', 'tiktok-staging.env');
const fingerprint = data => createHash('sha256').update(data).digest('hex');
function configuration(raw, { root, now = Date.now() }) {
  const invalid = () => { throw new Error('Perfil privado TK-01 inválido'); };
  let redirect;
  try { redirect = new URL(raw.TIKTOK_REDIRECT_URI); } catch { invalid(); }
  if (raw.MIO_TIKTOK_ENV !== 'staging-sandbox' || path.resolve(raw.MIO_STAGING_ROOT || '.') !== path.resolve(root) ||
      raw.TIKTOK_SANDBOX_CONFIRMED !== 'true' || raw.TIKTOK_TARGET_USER_CONFIRMED !== 'true' ||
      raw.NGROK_SENSITIVE_CAPTURE_DISABLED !== 'true' || redirect.protocol !== 'https:' ||
      !/^[a-z0-9-]+\.ngrok-free\.(dev|app)$/.test(redirect.host) || redirect.pathname !== '/auth/tiktok/callback' ||
      redirect.username || redirect.password || redirect.search || redirect.hash ||
      !/^[0-9]{13}$/.test(raw.MIO_OAUTH_UNTIL || '') || +raw.MIO_OAUTH_UNTIL > now + 8 * 3600000 + 60000) invalid();
  for (const key of ['TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET', 'TIKTOK_DEVELOPER_NAMESPACE']) {
    if (typeof raw[key] !== 'string' || !raw[key] || raw[key].length > 512 || /[\s\x00-\x1f\x7f]/.test(raw[key]) || /PLACEHOLDER|COMPLETAR/.test(raw[key])) invalid();
  }
  return { clientKey: raw.TIKTOK_CLIENT_KEY, clientSecret: raw.TIKTOK_CLIENT_SECRET,
    developer: raw.TIKTOK_DEVELOPER_NAMESPACE, redirectUri: redirect.href, publicOrigin: redirect.origin,
    localOrigin: 'https://localhost:4200', until: +raw.MIO_OAUTH_UNTIL };
}
function read(root) {
  const file = filename(root);
  if (!fs.existsSync(file)) return null;
  const data = fs.readFileSync(file, 'utf8');
  const config = configuration(parseEnv(data), { root });
  return { ...config, file, fingerprint: fingerprint(data) };
}
function current(config, now = Date.now()) {
  try { return !!config && config.until > now && fingerprint(fs.readFileSync(config.file, 'utf8')) === config.fingerprint; }
  catch { return false; }
}
function assertStaging(env, connection) {
  if (env.MIO_STAGING_PROFILE !== 'MIO-STAGING-LOCAL' || connection.name !== 'mio_staging' ||
      env.APP_URL !== 'https://localhost:4200' || env.CORS_ORIGINS !== env.APP_URL ||
      env.ACCOUNT_ROLE_SWITCHING_ENABLED !== 'false' || env.NODE_ENV !== 'production' || env.COMMERCE_ENABLED !== 'true' ||
      env.MIO_DEV_PROFILE || Object.values(require('./experimentalFlags').experimentalFlags(env)).some(v => v !== false && v !== 'off'))
    throw new Error('Login Kit reservado al staging local aislado');
}
module.exports = { configuration, read, current, assertStaging, filename };
