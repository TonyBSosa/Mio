const { AsyncLocalStorage } = require('node:async_hooks');
const { randomUUID } = require('node:crypto');
const context = new AsyncLocalStorage();
const components = new Set(['http', 'mongo', 'process', 'mail', 'storage', 'integration', 'worker', 'backup']);
const events = new Set(['request_completed', 'request_aborted', 'connected', 'disconnected', 'connection_error', 'startup_failed', 'listening', 'uncaught_exception', 'unhandled_rejection', 'recuperacion_trabajo_fallido', 'verificacion_trabajo_fallido', 'storage_unavailable', 'connection_lost', 'connection_failed', 'expiration_pending', 'backup_completed', 'restore_completed', 'backup_failed', 'notification_pendiente', 'notification_aceptado', 'notification_simulado', 'notification_fallido', 'notification_desconocido', 'notification_omitido', 'notification_failed']);
const categories = new Set(['success', 'validation', 'authorization', 'connectivity', 'database', 'external', 'unexpected', 'availability', 'timeout', 'autenticacion', 'cuota', 'proveedor', 'tls', 'conexion', 'procesamiento', 'configuracion', 'persistencia']);
const areas = new Set(['root', 'salud', 'auth', 'usuarios', 'clientes', 'lives', 'productos', 'pedidos', 'solicitudes-apartado', 'carrito', 'comprobantes', 'resumen', 'perfil-vendedor', 'public', 'cabina', 'buyer-live-link', 'other']);
const stages = new Set(['trabajo', 'configuracion_correo', 'preparar_correo', 'brevo_envio', 'smtp_envio', 'smtp_verificacion', 'verificacion_correo', 'configuracion_ttl', 'usuario_consulta', 'cuota_persistencia', 'token_persistencia', 'usuario_revalidacion', 'verificacion_trabajo']);
const codes = new Set(['ERATELIMIT','EPROVIDER','EAUTH','ETLS','ESOCKET','ECONNECTION','ECONNREFUSED','ETIMEDOUT','EDELIVERYTIMEOUT','EDNS','ENOTFOUND','EAI_AGAIN','CERT_HAS_EXPIRED','DEPTH_ZERO_SELF_SIGNED_CERT','ERR_TLS_CERT_ALTNAME_INVALID','UNABLE_TO_VERIFY_LEAF_SIGNATURE','EENVELOPE','EMESSAGE','NO_CLASIFICADO']);
function record(level, component, event, fields = {}) {
  const entry = { timestamp: new Date().toISOString(), level: ['info','warning','error','critical'].includes(level) ? level : 'error',
    component: components.has(component) ? component : 'process', event: events.has(event) ? event : 'connection_error',
    requestId: context.getStore()?.requestId || randomUUID() };
  // Lista cerrada: jamás serializar Error, headers, body, URL, IDs de negocio o campos arbitrarios.
  if (Number.isInteger(fields.status) && fields.status >= 100 && fields.status <= 599) entry.status = fields.status;
  if (Number.isFinite(fields.durationMs) && fields.durationMs >= 0) entry.durationMs = Math.round(fields.durationMs * 100) / 100;
  if (categories.has(fields.category)) entry.category = fields.category;
  if (areas.has(fields.area)) entry.area = fields.area;
  if (stages.has(fields.etapa)) entry.etapa = fields.etapa;
  if (codes.has(fields.codigo)) entry.codigo = fields.codigo;
  if (['GET','POST','PUT','PATCH','DELETE','HEAD','OPTIONS'].includes(fields.method)) entry.method = fields.method;

  if (component === 'process' && event === 'startup_failed') {
    const phases = ['database_connection','beta_database_verification','application_load','http_listen'];
    const startupCodes = ['DATABASE_MISMATCH','TRANSACTIONS_UNAVAILABLE','COLLECTION_MISSING',
      'INDEX_VERIFICATION_FAILED','INDEX_READ_FAILED','LEGACY_EMAIL_INDEX','STARTUP_OPERATION_FAILED'];
    if (phases.includes(fields.phase)) entry.phase = fields.phase;
    if (startupCodes.includes(fields.code)) {
      entry.code = fields.code;
      if (fields.code !== 'STARTUP_OPERATION_FAILED') for (const key of ['collection','index'])
        if (typeof fields[key] === 'string' && /^[a-zA-Z0-9_.$-]{1,180}$/.test(fields[key])) entry[key] = fields[key];
    }
  }
  return entry;
}
function write(level, component, event, fields) {
  const line = JSON.stringify(record(level, component, event, fields));
  if (level === 'error' || level === 'critical') console.error(line);
  else console.log(line);
}
function classify(error) {
  if (['MongoNetworkError','MongoServerSelectionError','MongooseServerSelectionError','MongoNotConnectedError'].includes(error?.name)) return 'database';
  if (error?.type === 'entity.parse.failed' || error?.status === 413) return 'validation';
  if ([401,403].includes(error?.status)) return 'authorization';
  if (error?.status >= 400 && error?.status < 500) return 'validation';
  return 'unexpected';
}
function capture(res, error) {
  res.locals ||= {};
  res.locals.operationalCategory = classify(error);
}
module.exports = { context, record, write, classify, capture };
