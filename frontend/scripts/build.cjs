const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

function initialFiles(stats, html) {
  const outputs = stats.outputs;
  const seen = new Set();
  const visit = file => {
    if (seen.has(file)) return;
    if (!outputs[file]) throw new Error('Falta un recurso inicial en las estadísticas');
    seen.add(file);
    for (const dependency of outputs[file].imports || []) {
      if (dependency.kind !== 'dynamic-import' && !dependency.external) visit(dependency.path);
    }
  };
  for (const match of html.matchAll(/<script[^>]+src="([^"]+\.js)"/g)) visit(match[1]);
  if (!seen.size) throw new Error('No se encontraron los scripts iniciales');
  return [...seen].filter(f => /\.(js|css)$/.test(f)).map(f => '/' + f);
}
async function finalize(front) {
  const dist = path.join(front, 'dist/mio/browser');
  if (!fs.existsSync(path.join(dist, 'ngsw.json'))) return;
  const config = JSON.parse(fs.readFileSync(path.join(front, 'ngsw-config.json'), 'utf8'));
  const stats = JSON.parse(fs.readFileSync(path.join(front, 'dist/mio/stats.json'), 'utf8'));
  const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  const initial = initialFiles(stats, html);
  for (const match of html.matchAll(/<link[^>]+href="([^"]+\.css)"/g)) initial.push('/' + match[1]);
  config.assetGroups[0].resources.files.push(...initial);
  const { Generator } = await import('@angular/service-worker/config');
  const list = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const file = path.join(dir, e.name);
    return e.isDirectory() ? list(file) : ['/' + path.relative(dist, file).split(path.sep).join('/')];
  });
  const resolve = file => path.join(dist, file);
  const adapter = {
    list: async () => list(dist),
    read: async file => fs.readFileSync(resolve(file), 'utf8'),
    hash: async file => crypto.createHash('sha1').update(fs.readFileSync(resolve(file))).digest('hex'),
    write: async () => { throw new Error('La generación solo puede leer recursos compilados'); },
  };
  const manifest = await new Generator(adapter, '/').process(config);
  fs.writeFileSync(path.join(dist, 'ngsw.json'), JSON.stringify(manifest, null, 2));
  console.log(`PWA: ${initial.length} recursos de arranque; rutas secundarias bajo demanda; API sin caché.`);
}
if (require.main === module) {
  const front = path.resolve(__dirname, '..');
  const args = process.argv.slice(2);
  try {
    execFileSync(process.execPath, [path.join(front, 'node_modules/@angular/cli/bin/ng.js'), 'build', ...args, '--stats-json'], { cwd: front, stdio: 'inherit', windowsHide: true });
    finalize(front).catch(e => { console.error(e.message); process.exitCode = 1; });
  } catch (e) { process.exitCode = typeof e.status === 'number' ? e.status : 1; }
}
module.exports = { initialFiles, finalize };
