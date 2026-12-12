const { test } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express'), http = require('node:http');
test('cabeceras: respuestas normales y errores; no confiar en HTTPS falsificado', async t => {
  const app = express(); app.disable('x-powered-by');
  app.use(require('../src/middlewares/securityHeaders'));
  app.get('/', (_,res)=>res.json({ok:true}));
  app.get('/api/private', (_,res)=>res.status(401).json({mensaje:'Sesión requerida'}));
  app.get('/error', (_,res)=>res.status(503).json({ok:false}));
  const server=http.createServer(app); await new Promise(r=>server.listen(0,'127.0.0.1',r));
  t.after(()=>new Promise(r=>server.close(r)));
  for(const route of ['/','/error','/api/private']) {
    const r=await fetch('http://127.0.0.1:'+server.address().port+route,{headers:{'X-Forwarded-Proto':'https'}});
    assert.equal(r.headers.get('x-content-type-options'),'nosniff');
    assert.equal(r.headers.get('x-frame-options'),'DENY');
    assert.equal(r.headers.get('referrer-policy'),'no-referrer');
    assert.match(r.headers.get('content-security-policy'),/frame-ancestors 'none'/);
    assert.equal(r.headers.get('x-powered-by'),null);
    if(route.startsWith('/api/'))assert.equal(r.headers.get('cache-control'),'no-store');
    assert.equal(r.headers.get('strict-transport-security'),null);
  }
  app.set('trust proxy',1);
  const secure=await fetch('http://127.0.0.1:'+server.address().port+'/',{headers:{'X-Forwarded-Proto':'https'}});
  assert.equal(secure.headers.get('strict-transport-security'),'max-age=31536000');
});
