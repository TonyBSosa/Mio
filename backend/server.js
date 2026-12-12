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

require('./src/services/processDiagnostics').install();
const log = require('./src/services/operationalLog');
const expressApp = require('./src/expressApp');
const connectDatabase = require("./src/config/db");

connectDatabase().then(() => {
  expressApp.listen(PORT, () => {
    log.write('info', 'process', 'listening', { category: 'success' });
  });
}).catch(() => {
  log.write('error', 'process', 'startup_failed', { category: 'database' });
  process.exit(1);
});
