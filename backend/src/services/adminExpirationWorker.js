const mongoose = require("mongoose");
// Un solo barrido por proceso; las guardas transaccionales permiten varios procesos.
// No abre conexiones ni puertos y no reintenta acciones de correo.
function start({ intervalMs = 1000 } = {}) {
  let busy = false;
  const timer = setInterval(async () => {
    if (busy || mongoose.connection.readyState !== 1) return;
    busy = true;
    try {
      await require("./adminAccountService").expireDue();
    } catch {
      console.error("admin_suspension_expiration_pending");
    } finally {
      busy = false;
    }
  }, intervalMs);
  timer.unref();
  return () => clearInterval(timer);
}
module.exports = { start };
