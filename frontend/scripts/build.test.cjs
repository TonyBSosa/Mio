const { test } = require('node:test');
const assert = require('node:assert/strict');
const { initialFiles } = require('./build.cjs');
test('el arranque incluye dependencias transitivas y excluye rutas diferidas', () => {
  const stats={outputs:{'main-A.js':{imports:[{path:'chunk-core.js',kind:'import-statement'},{path:'chunk-private.js',kind:'dynamic-import'}]},'chunk-core.js':{imports:[{path:'chunk-runtime.js',kind:'import-statement'}]},'chunk-runtime.js':{},'chunk-private.js':{}}};
  assert.deepEqual(initialFiles(stats,'<script src="main-A.js" type="module"></script>'),['/main-A.js','/chunk-core.js','/chunk-runtime.js']);
});
test('un grafo incompleto falla antes de publicar una caché de arranque incompleta', () => {
  assert.throws(()=>initialFiles({outputs:{}},'<script src="main-A.js"></script>'));
});
