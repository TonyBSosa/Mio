// Rechazar el arranque habitual del worktree antes de dotenv, proveedores o MongoDB.
const gitLocation = require('node:path').resolve(__dirname, '../.git');
if (require('node:fs').existsSync(gitLocation) && require('node:fs').statSync(gitLocation).isFile()) {
  throw new Error('Worktree MIO-DEV: usa npm run dev:start desde la raíz');
}
require('dotenv').config();
const PORT = process.env.PORT || 3000;
if (!process.env.MONGO_URI || !process.env.JWT_SECRET) {
  throw new Error('Configura MONGO_URI y JWT_SECRET antes de iniciar MIO');
}
const beta = process.env.MIO_BETA_PROFILE ? require('./src/config/renderBetaConfig') : null;
const betaConfig = beta?.configuration(); // Validar destino antes de cargar aplicación o DB.
const diagnostics = require('./src/services/processDiagnostics');
diagnostics.install();
try { require('./src/infra/processCollector').processCollector.start(); } catch { /* No afectar arranque */ }
const log = require('./src/services/operationalLog');
diagnostics.observeDatabase(require('mongoose').connection);
const connectDatabase = require('./src/config/db');
let phase = 'database_connection';
connectDatabase({
  ...(betaConfig ? { autoIndex: false, autoCreate: false } : {}),
  monitorCommands: require('./src/infra/config').isEnabled(),
}).then(async () => {
  phase = 'beta_database_verification';
  if (beta) await beta.verifyDatabase(require('mongoose').connection, betaConfig);
  phase = 'application_load';
  const expressApp = require('./src/expressApp');
  phase = 'http_listen';
  const server = require('node:http').createServer(expressApp);
  const capture = require('./src/live/observationRuntime').install(server, expressApp);
  const persistence = require('./src/infra/telemetryPersistenceService');
  try { persistence.startPeriodicPersistence(60000); } catch { /* No afectar arranque */ }
  const shutdown = async () => {
    try { persistence.stopPeriodicPersistence(); } catch {}
    try { require('./src/infra/processCollector').processCollector.stop(); } catch {}
    if (capture) await capture.close();
    await require('mongoose').disconnect();
  };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
  server.listen(PORT, '0.0.0.0', () => {
    log.write('info', 'process', 'listening', { category: 'success' });
  });
}).catch(async error => {
  const diagnostic = beta ? beta.startupDiagnostic(error, phase) : { phase, code: 'STARTUP_OPERATION_FAILED' };
  log.write('error', 'process', 'startup_failed', { category: ['database_connection','beta_database_verification'].includes(phase) ? 'database' : 'unexpected', ...diagnostic });
  await require('mongoose').disconnect();
  process.exitCode = 1;
});
