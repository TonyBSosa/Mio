const { AsyncLocalStorage } = require('node:async_hooks');
const { randomUUID } = require('node:crypto');
const context = new AsyncLocalStorage();
const components = new Set(['http', 'mongo', 'process', 'mail', 'storage', 'integration', 'worker', 'backup']);
const events = new Set(['request_completed', 'request_aborted', 'connected', 'disconnected', 'connection_error', 'startup_failed', 'listening', 'uncaught_exception', 'unhandled_rejection', 'recuperacion_trabajo_fallido', 'verificacion_trabajo_fallido', 'storage_unavailable', 'connection_lost', 'connection_failed', 'expiration_pending', 'backup_completed', 'restore_completed', 'backup_failed', 'notification_pendiente', 'notification_aceptado', 'notification_simulado', 'notification_fallido', 'notification_desconocido', 'notification_omitido', 'notification_failed']);
const categories = new Set(['success', 'validation', 'authorization', 'connectivity', 'database', 'external', 'unexpected', 'availability', 'timeout', 'autenticacion', 'cuota', 'proveedor', 'tls', 'conexion', 'procesamiento', 'configuracion', 'persistencia']);
const areas = new Set(['root', 'salud', 'auth', 'usuarios', 'clientes', 'lives', 'productos', 'pedidos', 'solicitudes-apartado', 'carrito', 'comprobantes', 'resumen', 'perfil-vendedor', 'public', 'cabina', 'buyer-live-link', 'other']);
const stages = new Set(['trabajo', 'configuracion_correo', 'preparar_correo', 'brevo_envio', 'smtp_envio', 'smtp_verificacion', 'verificacion_correo', 'configuracion_ttl', 'usuario_consulta', 'cuota_persistencia', 'token_persistencia', 'usuario_revalidacion', 'verificacion_trabajo']);
const codes = new Set(['ERATELIMIT','EPROVIDER','EAUTH','ETLS','ESOCKET','ECONNECTION','ECONNREFUSED','ETIMEDOUT','EDELIVERYTIMEOUT','EDNS','ENOTFOUND','EAI_AGAIN','CERT_HAS_EXPIRED','DEPTH_ZERO_SELF_SIGNED_CERT','ERR_TLS_CERT_ALTNAME_INVALID','UNABLE_TO_VERIFY_LEAF_SIGNATURE','EENVELOPE','EMESSAGE','NO_CLASIFICADO']);
const liveStages = new Set(['live_received','live_normalized','live_queue','live_context','live_transaction',
  'live_catalog','live_detection','live_sender','live_inventory','live_request','live_reservation',
  'live_observation','live_commit_attempt','live_commit','live_rollback','live_transaction_unknown','live_dropped','live_challenge']);
const liveResults = new Set(['started','accepted','rejected','general','consulta','negacion','clara','ambigua',
  'inexistente','agotado','duplicada','duplicate','pending','confirmed','observed','tentative',
  'observation_only','challenge','error','unknown','available','unavailable']);
const liveCodes = new Set(['LIVE_INVALID_EVENT','LIVE_QUEUE_LIMIT','LIVE_UNAUTHORIZED','LIVE_CONTEXT_CONFLICT',
  'LIVE_VALIDATION','LIVE_DUPLICATE_KEY','LIVE_DATABASE','LIVE_TRANSACTION','LIVE_PROCESSING','LIVE_COMMIT_UNKNOWN']);
const liveTerminal = new Set(['live_commit','live_rollback','live_transaction_unknown','live_dropped','live_challenge']);
events.add('live_processing');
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

  if (component === 'integration' && event === 'live_processing') {
    if (liveStages.has(fields.etapa)) entry.etapa = fields.etapa;
    if (liveStages.has(fields.falloEn)) entry.falloEn = fields.falloEn;
    if (liveResults.has(fields.resultado)) entry.resultado = fields.resultado;
    if (liveCodes.has(fields.codigo)) entry.codigo = fields.codigo;
    if (Number.isSafeInteger(fields.intento) && fields.intento >= 0 && fields.intento <= 100) entry.intento = fields.intento;
    if (['compradorNombre','tiendaNombre'].includes(fields.campo)) entry.campo = fields.campo;
  }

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
// Una correlación aleatoria por entrega; nunca derivada del mensaje, sujeto o petición cliente.
function withLiveComment(operation) {
  if (context.getStore()?.liveComment) return operation();
  return context.run({requestId:randomUUID(),liveComment:{etapa:'live_received',intento:0,terminal:false}},operation);
}
function liveStep(etapa, resultado = 'started', fields = {}) {
  const trace = context.getStore()?.liveComment;
  if (!trace || trace.terminal || !liveStages.has(etapa)) return;
  if (etapa === 'live_transaction' && resultado === 'started') trace.intento++;
  if (!liveTerminal.has(etapa)) trace.etapa = etapa;
  const level = resultado === 'error' || resultado === 'unknown' ? 'error' : resultado === 'rejected' ? 'warning' : 'info';
  try { write(level,'integration','live_processing',{...fields,etapa,resultado,intento:trace.intento}); }
  catch { /* El diagnóstico no puede convertir un commit en un fallo comercial. */ }
  if (liveTerminal.has(etapa)) trace.terminal = true;
}
function liveFailure(error, transaction = false) {
  const trace = context.getStore()?.liveComment;
  if (!trace || trace.terminal) return;
  let unknown = false;
  try { unknown = transaction && (Array.isArray(error?.errorLabels) && error.errorLabels.includes('UnknownTransactionCommitResult') ||
    typeof error?.hasErrorLabel === 'function' && error.hasErrorLabel('UnknownTransactionCommitResult')); }
  catch { /* Un error desconocido tampoco puede romper el diagnóstico seguro. */ }
  const codigo = unknown ? 'LIVE_COMMIT_UNKNOWN' : error?.name === 'ValidationError' ? 'LIVE_VALIDATION' :
    error?.code === 11000 ? 'LIVE_DUPLICATE_KEY' : [20,303].includes(error?.code) ? 'LIVE_TRANSACTION' :
    error?.status === 429 ? 'LIVE_QUEUE_LIMIT' : [401,403].includes(error?.status) ? 'LIVE_UNAUTHORIZED' :
    error?.status === 409 ? 'LIVE_CONTEXT_CONFLICT' : classify(error) === 'database' ? 'LIVE_DATABASE' : 'LIVE_PROCESSING';
  const campo = ['compradorNombre','tiendaNombre'].find(k=>error?.errors?.[k]);
  liveStep(unknown ? 'live_transaction_unknown' : transaction ? 'live_rollback' : 'live_dropped',
    unknown ? 'unknown' : 'error',{falloEn:trace.etapa,codigo,campo});
}
module.exports = { context, record, write, classify, capture, withLiveComment, liveStep, liveFailure };
