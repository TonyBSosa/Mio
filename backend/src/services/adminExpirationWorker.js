const mongoose = require('mongoose');
const log = require('./operationalLog');
// Un barrido por proceso, sin reintentar correos. Un aviso por racha de fallos.
function start({ intervalMs = 1000 } = {}) {
  let busy = false, reported = false;
  const timer = setInterval(async () => {
    if (busy || mongoose.connection.readyState !== 1) return;
    busy = true;
    try {
      await require('./adminAccountService').expireDue();
      reported = false;
    } catch (error) {
      if (!reported) log.write('error', 'worker', 'expiration_pending', { category: log.classify(error) });
      reported = true;
    } finally { busy = false; }
  }, intervalMs);
  timer.unref();
  return () => clearInterval(timer);
}
module.exports = { start };
