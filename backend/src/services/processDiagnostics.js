const log = require('./operationalLog');
let installed = false;
function install() {
  if (installed) return;
  installed = true;
  const fatal = event => {
    // Un proceso con una excepción no controlada no debe seguir atendiendo comercio.
    require('node:fs').writeSync(2, JSON.stringify(log.record('critical', 'process', event, { category: 'unexpected' })) + '\n');
    process.exit(1);
  };
  process.on('uncaughtException', () => fatal('uncaught_exception'));
  process.on('unhandledRejection', () => fatal('unhandled_rejection'));
}
const observed = new WeakSet();
function observeDatabase(connection) {
  if (observed.has(connection)) return;
  observed.add(connection);
  connection.on('connected', () => log.write('info','mongo','connected',{category:'success'}));
  connection.on('disconnected', () => log.write('warning','mongo','disconnected',{category:'database'}));
  connection.on('error', () => log.write('error','mongo','connection_error',{category:'database'}));
}
module.exports = { install, observeDatabase };
