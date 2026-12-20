// Verifica el artefacto real aprobado; no ejecuta scripts ni carga recursos de red.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const assert = require('node:assert/strict');
const { JSDOM, VirtualConsole } = require('../../frontend/node_modules/jsdom');
const sharp = require('../../backend/node_modules/sharp');
const { root, load } = require('./config.cjs');
async function verify() {
  load();
  const filename = path.join(root, 'frontend/public/presentacion-mio.html');
  const origin = JSON.parse(fs.readFileSync(path.join(root, 'docs/integracion/m10-c8-presentacion-origen.json')));
  const bytes = fs.readFileSync(filename), sha256 = crypto.createHash('sha256').update(bytes).digest('hex');
  assert.equal(sha256, origin.sha256, 'El HTML difiere del artefacto aprobado');
  const dom = new JSDOM(bytes.toString('utf8'), { virtualConsole: new VirtualConsole() });
  const doc = dom.window.document;
  try {
    const ids = ['problema', 'solucion', 'funcionalidades', 'arquitectura', 'tecnologias', 'manual', 'segmento', 'autor'];
    for (const id of ids) assert.equal(doc.querySelectorAll('section#' + id).length, 1, 'Sección: ' + id);
    const main = doc.querySelector('main').cloneNode(true);
    main.querySelectorAll('style,script,svg').forEach(el => el.remove());
    const words = main.textContent.trim().split(/\s+/).length;
    assert(words >= 700, 'Menos de 700 palabras en main');
    assert.equal(doc.documentElement.lang, 'es'); assert(doc.title.trim());
    assert(doc.body.textContent.includes('LEARN-CAP-D03DECFA'));
    assert(doc.querySelector('a[href="https://mio-web.onrender.com"]'));
    assert(doc.querySelector('a[href="https://github.com/TonyBSosa/Mio"]'));
    assert(doc.body.textContent.includes('Tony Sosa'));
    assert(/(?:sin|no\s+(?:existe|hay))\s+(?:un\s+)?cliente\s+formal\s+acreditado/i.test(doc.body.textContent), 'Declaración de segmento/cliente');
    assert.equal(doc.querySelectorAll('script,link[rel="stylesheet"],iframe,object,embed,base').length, 0);
    const assets = [...doc.querySelectorAll('[src],[srcset],[poster]')];
    for (const el of assets) for (const attr of ['src', 'srcset', 'poster']) {
      const value = el.getAttribute(attr); if (value) assert(value.startsWith('data:'), 'Recurso no embebido: ' + el.tagName);
    }
    for (const style of doc.querySelectorAll('style,[style]')) {
      const css = style.tagName === 'STYLE' ? style.textContent : style.getAttribute('style');
      assert(!/@import/i.test(css), 'Importación CSS externa');
      for (const match of css.matchAll(/url\(\s*["']?([^\s"')]+)/gi)) assert(match[1].startsWith('data:') || match[1].startsWith('#'), 'URL CSS externa');
    }
    const images = [];
    for (const img of doc.querySelectorAll('img')) {
      assert(img.alt.trim(), 'Imagen sin texto alternativo');
      const match = img.getAttribute('src').match(/^data:image\/(png|jpe?g|webp);base64,([\s\S]+)$/i);
      assert(match, 'Imagen no raster embebida esperada');
      const metadata = await sharp(Buffer.from(match[2], 'base64')).metadata();
      assert(metadata.width > 0 && metadata.height > 0);
      images.push({ alt: img.alt, format: metadata.format, width: metadata.width, height: metadata.height });
    }
    const svg = doc.querySelectorAll('svg').length; assert(images.length + svg >= 3);
    for (const a of doc.querySelectorAll('a[href^="#"]')) assert(doc.getElementById(a.getAttribute('href').slice(1)), 'Ancla rota');
    return { result: 'PASSED', at: new Date().toISOString(), artifact: 'frontend/public/presentacion-mio.html',
      sha256, sourceIdentical: true, bytes: bytes.length, language: 'es', title: doc.title, academicSections: ids,
      coverSections: 1, wordsInMainExcludingSvg: words, minimumWords: 700, images, inlineSvg: svg,
      externalStyles: 0, scripts: 0, externalAssetReferences: 0, internalAnchorsValid: true,
      academicToken: true, appAndRepositoryLinks: true, author: 'Tony Sosa', client: 'SEGMENT_ONLY_NO_FORMAL_CLIENT',
      method: 'JSDOM structural parsing without scripts/resources; Sharp image decode; SHA256 source equality',
      deploymentAccredited: false };
  } finally { dom.window.close(); }
}
if (require.main === module) {
  if (process.argv.length !== 2) throw Error('El verificador no admite argumentos');
  verify().then(result => { fs.writeFileSync(path.join(root, 'docs/integracion/m10-c8-presentacion-academica.json'), JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify(result)); }).catch(error => { console.error(error.message); process.exitCode = 1; });
}
module.exports = { verify };
