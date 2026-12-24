const { randomBytes, createHash } = require('node:crypto');
const secret = () => randomBytes(32).toString('base64url');
const hash = v => createHash('sha256').update(typeof v === 'string' ? v : '').digest('hex');
const fail = () => Object.assign(new Error('Autenticación no disponible o vencida'), { status: 400 });
const validReturn = v => typeof v === 'string' && !/[\r\n]/.test(v) && /^\/catalogo\/[a-f\d]{24}(?:\?(?:(?:producto|deseo)=[a-f\d]{24}|compras=1))?$/i.test(v) ? v : '';
// Dos pruebas independientes: secreto del iniciador local y prueba del popup OAuth.
// Ninguna sesión MIO, código OAuth o prueba de finalización viaja en una URL.
function createOAuthFlow({ adapter, authenticate, completeLogin, publicOrigin, localOrigin, enabled, prepareLink, linkAccount, profile, now = Date.now }) {
  const flows = new Map(), states = new Map();
  function cleanup() { for (const [id,f] of flows) if (f.expires <= now()) { flows.delete(id); if(f.state) states.delete(f.state); } }
  function gate() { cleanup(); if (!enabled()) throw Object.assign(fail(), { status: 503 }); }
  function begin(volver, context, registration) {
    gate(); if (flows.size >= 100) throw Object.assign(fail(), { status: 429 });
    const id = secret(), browserSecret = secret();
    flows.set(id, { context, registration, hash: hash(browserSecret), volver: validReturn(volver), expires: now()+300000, started: false });
    return { id, secret: browserSecret, url: publicOrigin+'/auth/tiktok/start?flow='+id, publicOrigin };
  }
  function start(id) {
    gate(); const f=flows.get(id); if(!f || f.started) throw fail();
    f.started=true; const p=(f.context?.purpose==='live-profile'?profile.adapter:adapter).begin(); f.state=new URL(p.url).searchParams.get('state'); states.set(f.state,id);
    return p;
  }
  async function callback(query, browser) {
    gate(); const id=states.get(query.state); states.delete(query.state);
    const f=flows.get(id); if (!f || f.finishing) throw fail();
    f.finishing=true;
    try {
      f.auth=await (f.context?.purpose==='live-profile'?profile.authenticate:f.context ? prepareLink : authenticate)({ state:query.state, code:query.code, error:query.error, browser });
      gate();
      const proof=secret(); f.proofHash=hash(proof); f.expires=now()+60000;
      try { require('../infra/serviceCollectors').serviceCollectors.recordTikTokOAuth({ success: true }); } catch {}
      return { type:'mio-tiktok', id, proof };
    } catch (err) {
      try { require('../infra/serviceCollectors').serviceCollectors.recordTikTokOAuth({ success: false, errorCode: err?.code || 'OAUTH_FAILED' }); } catch {}
      flows.delete(id); return { type:'mio-tiktok', id, error:true };
    }
  }
  function complete({ id, secret: input, proof } = {}, context) {
    gate(); const f=flows.get(id);
    if(!f?.auth || !input || !proof || f.hash!==hash(input) || f.proofHash!==hash(proof)) throw fail();
    if (Boolean(f.context) !== Boolean(context)) throw fail();
    if (f.context) {
      if (!context || String(context.usuarioId)!==String(f.context.usuarioId) || String(context.sid)!==String(f.context.sid)) throw fail();
      if (context.rol !== f.context.rol) throw fail();
      if (context.purpose !== f.context.purpose) throw fail();
      if (f.context.purpose==='live-profile') {
        if (context.identityId!==f.context.identityId || context.identityRevision!==f.context.identityRevision || context.cv!==f.context.cv) throw fail();
        flows.delete(id); return profile.complete(f.auth,f.context);
      }
      flows.delete(id); return linkAccount(f.auth, f.context);
    }
    flows.delete(id);
    if (completeLogin) return Promise.resolve(completeLogin(f.auth, f.registration)).then(auth => ({ ...auth, volver: f.volver }));
    return { ...f.auth, volver:f.volver };
  }
  return { begin,start,callback,complete,localOrigin };
}
module.exports={ createOAuthFlow, validReturn };
