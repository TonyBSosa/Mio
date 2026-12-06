const fs = require('node:fs'), path = require('node:path');
const { local, root, load } = require('./config.cjs');
const file = path.join(local, 'cabina-demo.json');
function enabled(config) {
  if (!fs.existsSync(file)) return false;
  const m = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (m.root !== root || m.instanceId !== config.instanceId || m.mode !== 'simulated' || m.until <= Date.now()) return false;
  return true;
}
function apply(config) {
  if (!enabled(config)) return false;
  Object.assign(process.env, { LIVE_CAPTURE_MODE: 'simulated', LIVE_PURCHASE_DETECTION_ENABLED: 'true',
    LIVE_CATALOG_POLICY_ENABLED: 'true', BUYER_CART_ENABLED: 'true' });
  if(JSON.parse(fs.readFileSync(file,'utf8')).academic===true)process.env.BUYER_LINKING_MODE='experimental';
  return true;
}
if (require.main === module) {
  const config = load();
  if (process.argv.includes('--off')) {
    if (fs.existsSync(file)) fs.unlinkSync(file);
    console.log('Demostración deshabilitada. Reinicia MIO-DEV.');
  } else {
    fs.writeFileSync(file, JSON.stringify({ root, instanceId: config.instanceId, mode: 'simulated', academic: process.argv.includes('--academic'), until: Date.now() + 8 * 3600000 }));
    console.log(process.argv.includes('--academic')?'Ensayo académico CONTROLADO habilitado por 8 horas. Sin captura externa ni cambios en .env.dev. Reinicia MIO-DEV.':'Demostración SIMULADA habilitada por 8 horas. Reinicia MIO-DEV.');
  }
}
module.exports = { apply, enabled };
