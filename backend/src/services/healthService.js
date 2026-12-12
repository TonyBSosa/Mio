const mongoose = require('mongoose');
function createHealthHandler({ connection = mongoose.connection, timeoutMs = 1000 } = {}) {
  let pending;
  const check = async () => {
    if (connection.readyState !== 1 || !connection.db) return false;
    let timer;
    try {
      const result = await Promise.race([
        connection.db.command({ ping: 1 }, { timeoutMS: Math.max(1, timeoutMs - 50), maxTimeMS: Math.max(1, timeoutMs - 100) }),
        new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('HEALTH_TIMEOUT')), timeoutMs); }),
      ]);
      return result?.ok === 1 && connection.readyState === 1;
    } catch { return false; }
    finally { clearTimeout(timer); }
  };
  return async (_req, res) => {
    res.set({ 'Cache-Control': 'no-store, max-age=0', Pragma: 'no-cache', Expires: '0' });
    // Solo comparte el ping en curso; nunca conserva un resultado entre sondeos.
    if (!pending) pending = check().finally(() => { pending = undefined; });
    const ok = await pending;
    if (!ok) { res.locals ||= {}; res.locals.operationalCategory = 'database'; }
    res.status(ok ? 200 : 503).json({ ok });
  };
}
module.exports = { createHealthHandler };
