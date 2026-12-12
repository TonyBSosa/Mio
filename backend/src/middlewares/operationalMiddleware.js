const { randomUUID } = require('node:crypto');
const log = require('../services/operationalLog');
function requestLog(req, res, next) {
  if (res.locals?.operationalRequest) return next();
  res.locals ||= {};
  res.locals.operationalRequest = true;
  const requestId = randomUUID(), started = performance.now();
  const segment = req.path.split('/')[2];
  const area = req.path === '/' ? 'root' : req.path.includes('/comprobantes') ? 'comprobantes' : segment || 'other';
  const health = req.path === '/api/salud';
  res.set('X-Request-Id', requestId);
  log.context.run({ requestId }, () => {
    let completed = false;
    const finish = aborted => {
      if (completed) return;
      completed = true;
      const status = aborted ? 499 : res.statusCode;
      if (health && status === 200) return; // No generar ruido por cada sondeo sano.
      const category = res.locals.operationalCategory || (aborted ? 'connectivity' : status >= 500 ? 'availability' :
        [401,403].includes(status) ? 'authorization' : status >= 400 ? 'validation' : 'success');
      log.context.run({ requestId }, () => log.write(status >= 500 ? 'error' : status >= 400 ? 'warning' : 'info',
        'http', aborted ? 'request_aborted' : 'request_completed',
        { status, durationMs: performance.now() - started, method: req.method, area, category }));
    };
    res.once('finish', () => finish(false));
    res.once('close', () => finish(!res.writableFinished));
    next();
  });
}
function errorHandler(error, req, res, next) {
  log.capture(res, error);
  if (res.headersSent) {
    // No delegar al handler HTML de Express: podría imprimir el error original.
    res.destroy();
    return;
  }
  const status = error.type === 'entity.parse.failed' ? 400 : error.status === 413 ? 413 : 503;
  res.status(status).json({ mensaje: status === 400 ? 'Solicitud invalida' :
    status === 413 ? 'Solicitud demasiado grande' : 'No se pudo procesar la solicitud' });
}
module.exports = { requestLog, errorHandler };
