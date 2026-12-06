// End-to-end against this worktree's guarded DEV API; never print credentials/links.
const fs = require('node:fs');
const path = require('node:path');
const { randomBytes } = require('node:crypto');
const { load, local, ports } = require('./config.cjs');
(async () => {
  const config=load(), base=`http://127.0.0.1:${ports.api}`;
  const health=await fetch(base+'/__dev/health').then(r=>r.json());
  if(health.instanceId!==config.instanceId || health.providers.smtp!=='SIMULATED')throw new Error();
  const access=JSON.parse(fs.readFileSync(path.join(local,'mailbox-access.json'),'utf8'));
  if(access.instanceId!==config.instanceId)throw new Error();
  const email='mailbox-'+randomBytes(12).toString('hex')+'@mio-dev.invalid';
  const first='Synthetic initial '+randomBytes(16).toString('hex');
  const final='Synthetic verified '+randomBytes(16).toString('hex');
  const reset='Synthetic recovery '+randomBytes(16).toString('hex');
  let checks=0;
  const check=value=>{if(!value)throw new Error();checks++;};
  async function call(route,body,token) {
    const response=await fetch(base+'/api/auth'+route,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})});
    return {status:response.status,data:await response.json()};
  }
  async function message(type) {
    for(let attempt=0;attempt<40;attempt++) {
      const response=await fetch(base+'/__dev/mailbox/messages',{headers:{Authorization:'Bearer '+access.capability}});
      if(!response.ok)throw new Error();
      const found=(await response.json()).find(m=>m.email===email&&m.type===type);
      if(found)return new URLSearchParams(new URL(found.url).hash.slice(1)).get('token');
      await new Promise(r=>setTimeout(r,100));
    }
    throw new Error();
  }
  // Legal versions come from the existing public contract, not guessed constants.
  const legal=require('../../backend/src/config/legalConfig');
  const registration={nombre:'Prueba sintética bandeja',email,password:first,rol:'cliente',terminosAceptados:true,
    terminosVersion:legal.TERMINOS_VERSION_ACTUAL,privacidadVersion:legal.PRIVACIDAD_VERSION_ACTUAL};
  const result=await call('/register',registration);
  check(result.status===201&&result.data.verificationRequired&&!result.data.token);
  const verification=await message('verification');
  check((await call('/email-verification/confirm',{token:verification,password:final})).status===200);
  check((await call('/email-verification/confirm',{token:verification,password:final})).status===400);
  const login=await call('/login',{email,password:final});check(login.status===200&&!!login.data.token);
  check((await call('/forgot-password',{email})).status===200);
  const recovery=await message('recovery');
  check((await call('/reset-password',{token:recovery,password:reset})).status===200);
  check((await call('/reset-password',{token:recovery,password:reset})).status===400);
  check((await call('/login',{email,password:final})).status===401);
  check((await call('/me',null,login.data.token)).status===401);
  const fresh=await call('/login',{email,password:reset});check(fresh.status===200&&!!fresh.data.token);
  check((await call('/logout',{},fresh.data.token)).status===200);
  const report={passed:checks,failed:0,source:'SIMULATED',http:'REAL_LOOPBACK',syntheticAccountCreated:true};
  fs.writeFileSync(path.join(local,'smoke-mailbox.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify(report));
})().catch(()=>{console.error('Smoke bandeja DEV falló; no se imprimen datos privados.');process.exitCode=1;});
