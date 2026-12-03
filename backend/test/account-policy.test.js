const { test } = require('node:test');
const assert = require('node:assert/strict');
const { roleSwitchingEnabled } = require('../src/config/accountPolicy');
const { switchRole } = require('../src/services/accountService');
const User = require('../src/models/users');
const Session = require('../src/models/sesion');
const jwt = require('jsonwebtoken');

test('flag de roles apagado por defecto e independiente de experimentales', () => {
  assert.equal(roleSwitchingEnabled({}), false);
  for (const value of ['false', '', 'TRUE', '1'])
    assert.equal(roleSwitchingEnabled({ACCOUNT_ROLE_SWITCHING_ENABLED:value}), false);
  assert.equal(roleSwitchingEnabled({ACCOUNT_ROLE_SWITCHING_ENABLED:'true'}), true);
  assert.equal(roleSwitchingEnabled({BUYER_TIKTOK_LOGIN_ENABLED:'true'}), false);
});

test('apagado: API y servicio rechazan habilitar/alternar sin escribir ni cambiar sesiones', async t => {
  const previous = process.env.ACCOUNT_ROLE_SWITCHING_ENABLED;
  delete process.env.ACCOUNT_ROLE_SWITCHING_ENABLED;
  t.after(() => { if(previous === undefined) delete process.env.ACCOUNT_ROLE_SWITCHING_ENABLED; else process.env.ACCOUNT_ROLE_SWITCHING_ENABLED=previous; });
  process.env.JWT_SECRET='account-policy-isolated-test';
  const user={_id:'507f1f77bcf86cd799439011',nombre:'Prueba',rol:'cliente',estado:'activo'};
  const session={_id:'507f1f77bcf86cd799439012',activeRole:'cliente'};
  t.mock.method(User,'findById',async()=>user);
  for(const model of [User,Session]) for(const method of ['updateOne','findOneAndUpdate','create'])
    t.mock.method(model,method,()=>{assert.fail('No se permite escribir');});
  t.mock.method(Session,'findOne',async()=>session);
  const app=require('../src/expressApp');
  const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
  t.after(()=>{server.closeAllConnections();server.close();});
  const base='http://127.0.0.1:'+server.address().port+'/api/auth';
  const token=jwt.sign({id:user._id,sid:session._id},process.env.JWT_SECRET);
  const headers={Authorization:'Bearer '+token,'Content-Type':'application/json'};
  const policy=await fetch(base+'/role-policy');
  assert.equal(policy.headers.get('cache-control'),'no-store');
  assert.deepEqual(await policy.json(),{enabled:false});
  for(const roles of [undefined,['cliente','vendedor']]) {
    if(roles) user.roles=roles;
    const before=JSON.stringify({user,session});
    await assert.rejects(switchRole(user,session._id,{rol:'vendedor',confirmar:true,password:'vigente'}),{status:403});
    const rejected=await fetch(base+'/role',{method:'POST',headers,body:JSON.stringify({rol:'vendedor',confirmar:true,password:'vigente'})});
    assert.equal(rejected.status,403);
    assert.equal(JSON.stringify({user,session}),before);
    const profile=await fetch(base+'/me',{headers});assert.equal(profile.status,200);
    assert.equal((await profile.json()).rol,'cliente');
  }
  // Una sesión histórica sin activeRole sigue usando el rol persistido.
  delete session.activeRole;user.rol='vendedor';
  assert.equal((await (await fetch(base+'/me',{headers})).json()).rol,'vendedor');
  // La reactivación es visible por el mismo contrato; 7.8 cubre el cambio real.
  process.env.ACCOUNT_ROLE_SWITCHING_ENABLED='true';
  assert.deepEqual(await (await fetch(base+'/role-policy')).json(),{enabled:true});
});


test('registro y login independientes conservan el rol solicitado y no habilitan otro', async t => {
  const auth=require('../src/services/authService');
  const verification=require('../src/services/verificacionService');
  t.mock.method(verification,'encolar',()=>{});
  let registered;
  t.mock.method(User,'findOne',()=>({select:async()=>registered}));
  // En el registro todavía no existe el correo; en login se devuelve el creado.
  const find=t.mock.method(User,'findOne',()=>null);
  t.mock.method(User,'create',async data=>{
    assert.equal(data.roles,undefined);
    registered={...data,_id:'507f1f77bcf86cd799439021',estado:'activo'};
    return registered;
  });
  t.mock.method(User,'exists',async()=>true);
  t.mock.method(Session,'create',async data=>{
    assert.equal(data.activeRole,undefined);
    return {_id:'507f1f77bcf86cd799439022'};
  });
  process.env.JWT_SECRET='account-policy-register-test';
  for(const rol of ['cliente','vendedor']) {
    find.mock.mockImplementation(()=>null);
    const result=await auth.registrar({nombre:'Registro',email:rol+'@example.invalid',password:'Clave segura 2026 abc',rol,roles:['admin','cliente','vendedor']});
    assert.equal(result.verificationRequired,true);
    assert.equal(registered.rol,rol);
    registered.emailVerificationRequired=false;
    find.mock.mockImplementation(()=>({select:async()=>registered}));
    const login=await auth.login({email:registered.email,password:'Clave segura 2026 abc'});
    assert.equal(login.rol,rol);assert.deepEqual(login.roles,[rol]);assert.ok(login.token);
  }
});
