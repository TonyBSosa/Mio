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

connectDatabase(betaConfig ? { autoIndex: false, autoCreate: false } : {}).then(async () => {
  if (beta) await beta.verifyDatabase(require('mongoose').connection, betaConfig);
  const expressApp = require("./src/expressApp");
  expressApp.listen(PORT, '0.0.0.0', () => {
    console.log(`Servidor corriendo en puerto ${PORT}`);
  });
}).catch(async () => {
  console.error('MIO_START_FAILED: comprobar configuración y base autorizada.');
  await require('mongoose').disconnect(); process.exitCode = 1;
});
