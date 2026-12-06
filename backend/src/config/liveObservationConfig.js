// Permiso general de acceso al conector; las cuentas se validan contra sesión e identidad.
function configuration(env = process.env) {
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
module.exports = { configuration, access };
