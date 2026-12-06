const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
const { spawn } = require('node:child_process');
const { root, local, load, childEnv, mongoBinary } = require('./config.cjs');
(async () => {
  const env = childEnv(load()); delete env.MONGO_URI;
  await new Promise((resolve, reject) => {
    const s = net.createServer(); s.once('error', reject);
    s.listen(27182, '127.0.0.1', () => s.close(resolve));
  });
  console.log('Demostracion PRIVADA: MongoDB real aislado; LIVE e identidad SIMULADOS. No modifica flags del servidor DEV.');
  const child = spawn(process.execPath, ['--test', '--test-reporter=tap', 'test/reservas-aisladas.test.js'], {
    cwd: path.join(root, 'backend'), env: { ...env, MIO_RESERVAS_MONGOD: mongoBinary, MIO_73_DEMO_ONLY: 'true' },
    windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  child.stdout.on('data', b => { output += b; }); child.stderr.on('data', b => { output += b; });
  const code = await new Promise((resolve, reject) => { child.once('error', reject); child.once('close', resolve); });
  fs.writeFileSync(path.join(local, 'demo-cart-7.3.log'), output);
  if (code !== 0) throw new Error('Demostracion no aprobada; consultar log local');
  const report = JSON.parse(fs.readFileSync(path.join(root, 'docs/integracion/demo-7.3.json'), 'utf8'));
  if (report.result !== 'PASSED') throw new Error('No existe evidencia completa de demostracion');
  console.log(JSON.stringify(report));
})().catch(e => { console.error(e.message); process.exitCode = 1; });
