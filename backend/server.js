// El worktree integrado tiene un arranque con guardas y adaptadores locales.
// Rechazar ANTES de leer dotenv o abrir MongoDB por la entrada habitual.
const gitLocation = require('node:path').resolve(__dirname, '../.git');
if (require('node:fs').existsSync(gitLocation) && require('node:fs').statSync(gitLocation).isFile()) {
  throw new Error('Worktree MIO-DEV: usa npm run dev:start desde la raíz');
}
require("dotenv").config();

const PORT = process.env.PORT || 3000;

if (!process.env.MONGO_URI || !process.env.JWT_SECRET) {
  throw new Error('Configura MONGO_URI y JWT_SECRET antes de iniciar MIO');
}

const beta = process.env.MIO_BETA_PROFILE ? require('./src/config/renderBetaConfig') : null;
const betaConfig = beta?.configuration(); // Validar destino antes de cargar aplicación o DB.
const connectDatabase = require("./src/config/db");
let phase = 'database_connection';

connectDatabase(betaConfig ? { autoIndex: false, autoCreate: false } : {}).then(async () => {
  phase = 'beta_database_verification';
  if (beta) await beta.verifyDatabase(require('mongoose').connection, betaConfig);
  phase = 'application_load';
  const expressApp = require("./src/expressApp");
  phase = 'http_listen';
  const server = require('node:http').createServer(expressApp);
  const capture = require('./src/live/observationRuntime').install(server, expressApp);
  if (capture) process.once('SIGTERM', async () => {
    await capture.close(); await require('mongoose').disconnect();
  });
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Servidor corriendo en puerto ${PORT}`);
  });
}).catch(async error => {
  console.error('MIO_START_FAILED', JSON.stringify(beta ? beta.startupDiagnostic(error, phase) : { phase, code: 'STARTUP_OPERATION_FAILED' }));
  await require('mongoose').disconnect(); process.exitCode = 1;
});
