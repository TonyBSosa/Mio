// Permiso general de acceso al conector; las cuentas se validan contra sesión e identidad.
function configuration(env = process.env) {
  if (!['false','true'].includes(env.TIKTOK_LIVE_RESERVATIONS_ENABLED ?? 'false')) throw new Error('Flag de reservas LIVE inválido');
  if (env.TIKTOK_LIVE_RESERVATIONS_ENABLED === 'true' && env.TIKTOK_LIVE_OBSERVATION_ENABLED !== 'true') throw new Error('Reservas LIVE requieren captura autorizada');
  if ((env.TIKTOK_LIVE_OBSERVATION_ENABLED ?? 'false') === 'false') return null;
  const fail = () => { throw new Error('Configuración de observación LIVE inválida'); };
  if (env.TIKTOK_LIVE_OBSERVATION_ENABLED !== 'true' || env.MIO_BETA_PROFILE !== 'render-sandbox' ||
      env.NODE_ENV !== 'production' || env.TIKTOK_LIVE_ACCESS_CONFIRMED !== 'true' ||
      env.LIVE_CAPTURE_MODE !== 'off' || env.LIVE_PURCHASE_DETECTION_ENABLED !== 'false' ||
      (env.BUYER_LINKING_MODE ?? 'off') !== 'off') fail();
  if (env.EULER_API_KEY !== undefined && (!env.EULER_API_KEY || env.EULER_API_KEY.length > 512 || /[\s\x00-\x1f\x7f]/.test(env.EULER_API_KEY))) fail();
  return { enabled:true };
}
function access(context, env = process.env) {
  try { return !!configuration(env); } catch { return false; }
}
// Habilitación acotada; conserva todos los flags experimentales apagados.
function reservationsEnabled(env = process.env) {
  try { return env.TIKTOK_LIVE_RESERVATIONS_ENABLED === 'true' && !!configuration(env); } catch { return false; }
}
const VERSION = 'live-beta-v1';
const scope = () => ({commercialVersion:VERSION,esPrueba:true,canalOrigen:'live',
  emisorId:{$type:'objectId'},liveId:{$type:'objectId'},compradorId:null});
const managed = r => !!r && r.commercialVersion === VERSION && r.esPrueba === true &&
  r.canalOrigen === 'live' && !!r.emisorId && !!r.liveId && !r.compradorId;
function reservationsReady() {
  const c = require('mongoose').connection;
  return reservationsEnabled() && c.readyState === 1 && c.name === 'mio_staging';
}
module.exports = { configuration, access, reservationsEnabled, reservationsReady, managed, scope, VERSION };
