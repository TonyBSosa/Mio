// Permiso operativo independiente de OAuth, identidad de compradores y comercio.
function configuration(env = process.env, now = Date.now()) {
  if ((env.TIKTOK_LIVE_OBSERVATION_ENABLED ?? 'false') === 'false') return null;
  const fail = () => { throw new Error('Configuración de observación LIVE inválida'); };
  if (env.TIKTOK_LIVE_OBSERVATION_ENABLED !== 'true' || env.MIO_BETA_PROFILE !== 'render-sandbox' ||
      env.NODE_ENV !== 'production' || env.TIKTOK_LIVE_ACCESS_CONFIRMED !== 'true' ||
      env.LIVE_CAPTURE_MODE !== 'off' || env.LIVE_PURCHASE_DETECTION_ENABLED !== 'false' ||
      (env.BUYER_LINKING_MODE ?? 'off') !== 'off' ||
      !/^\d{13}$/.test(env.TIKTOK_LIVE_OBSERVATION_UNTIL || '') ||
      +env.TIKTOK_LIVE_OBSERVATION_UNTIL > now + 8 * 3600000 + 60000) fail();
  let sellers;
  try { sellers = JSON.parse(env.TIKTOK_LIVE_AUTHORIZED_SELLERS); } catch { fail(); }
  if (!sellers || Array.isArray(sellers) || typeof sellers !== 'object' ||
      !Object.keys(sellers).length || Object.keys(sellers).length > 20 ||
      Object.entries(sellers).some(([id, handle]) => !/^[a-f0-9]{24}$/.test(id) ||
        typeof handle !== 'string' || !/^[a-zA-Z0-9_.]{1,24}$/.test(handle)) ||
      new Set(Object.values(sellers).map(h => h.toLowerCase())).size !== Object.keys(sellers).length) fail();
  if (env.EULER_API_KEY !== undefined && (!env.EULER_API_KEY || env.EULER_API_KEY.length > 512 || /[\s\x00-\x1f\x7f]/.test(env.EULER_API_KEY))) fail();
  return { sellers, until: +env.TIKTOK_LIVE_OBSERVATION_UNTIL };
}
function access(context, env = process.env, now = Date.now()) {
  try {
    const config = configuration(env, now);
    return !!config && config.until > now && !!config.sellers[context.vendedorId] &&
      (!context.handle || config.sellers[context.vendedorId] === context.handle);
  } catch { return false; }
}
function handleFor(vendedorId) { return configuration()?.sellers[vendedorId]; }
module.exports = { configuration, access, handleFor };
