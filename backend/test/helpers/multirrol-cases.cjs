const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
module.exports = async function(t) {
 const previous = process.env.ACCOUNT_ROLE_SWITCHING_ENABLED;
 process.env.ACCOUNT_ROLE_SWITCHING_ENABLED = 'true';
 try {
 const User=require('../../src/models/users'), Identity=require('../../src/models/identidadExterna'), Session=require('../../src/models/sesion');
 const {switchRole,reauthenticate}=require('../../src/services/accountService');
 const {generarToken}=require('../../src/services/sessionService');
 const jwt=require('jsonwebtoken');
 const {createIdentityService}=require('../../src/services/externalIdentityService');
 const service=createIdentityService({enabled:()=>true,verifyLoginAssertion:async c=>c});
 const password='Clave multirrol segura 2026';
 const makeUser=async extra=>User.create({nombre:'Cuenta 7.8',email:randomUUID()+'@example.invalid',password:await require('bcryptjs').hash(password,10),rol:'cliente',estado:'activo',...extra});
 const makeContext=async u=>({usuarioId:u.id,sid:jwt.decode(await generarToken(u)).sid,cv:u.credentialVersion??null});
 const claim=extra=>({proveedor:'tiktok',namespace:'multirrol-app',openId:randomUUID(),username:'mismo_username',evidence:{method:'provider_verified',reference:randomUUID(),verifiedAt:new Date()},...extra});
 await t.test('7.8: roles por sesión, consentimiento, contraseña y rechazo de admin/mass assignment',async()=>{
   const u=await makeUser(),c=await makeContext(u),other=await makeContext(u);
   await assert.rejects(switchRole(u,c.sid,{rol:'admin',confirmar:true,password}),{status:400});
   await assert.rejects(switchRole(u,c.sid,{rol:'vendedor',password}),{status:403});
   await assert.rejects(switchRole(u,c.sid,{rol:'vendedor',confirmar:true,password:'incorrecta'}),{status:403});
   const result=await switchRole(u,c.sid,{rol:'vendedor',confirmar:true,password,roles:['admin'],usuarioId:randomUUID()});
   assert.deepEqual(result.roles,['cliente','vendedor']);assert.equal(result.rol,'vendedor');assert.equal(String(result._id),u.id);
   const stored=await User.findById(u._id);assert.equal(stored.rol,'cliente');assert.deepEqual([...stored.roles],['cliente','vendedor']);
   assert.equal((await Session.findById(c.sid)).activeRole,'vendedor');assert.equal((await Session.findById(other.sid)).activeRole,undefined);
   assert.equal((await switchRole(u,c.sid,{rol:'cliente'})).rol,'cliente');
   const req={headers:{authorization:'Bearer '+jwt.sign({id:u.id,sid:c.sid,cv:null,rol:'admin'},process.env.JWT_SECRET)}};let allowed=false;
   await require('../../src/middlewares/authMiddleware')(req,{status(){return this},json(){return this}},()=>{allowed=true});
   assert.equal(allowed,true);assert.equal(req.usuario.rol,'cliente');
   const ext=await User.create({nombre:'Externa',rol:'cliente',authenticationMode:'external'}),ec=await makeContext(ext);
   await assert.rejects(switchRole(ext,ec.sid,{rol:'vendedor',confirmar:true,password}),{status:403});
   const admin=await makeUser({rol:'admin'}),ac=await makeContext(admin);
   await assert.rejects(switchRole(admin,ac.sid,{rol:'vendedor',confirmar:true,password}),{status:403});
 });
 await t.test('7.8: cuenta OAuth puede habilitar ambos roles con sesión reciente y nunca administración',async()=>{
   const p=claim(),login=await service.authenticate(p),u=await User.findById(login._id),sid=jwt.decode(login.token).sid;
   await assert.rejects(switchRole(u,sid,{rol:'vendedor'}),{status:403});
   const dual=await switchRole(u,sid,{rol:'vendedor',confirmar:true});assert.deepEqual(dual.roles,['cliente','vendedor']);
   assert.equal((await User.findById(u.id)).authenticationMode,'external');assert.equal((await User.findById(u.id)).password,undefined);
   await assert.rejects(switchRole(u,sid,{rol:'admin',confirmar:true}),{status:400});
   const p2=claim(),old=await service.authenticate(p2),oldUser=await User.findById(old._id),oldSid=jwt.decode(old.token).sid;
   await Session.collection.updateOne({_id:new (require('mongoose').Types.ObjectId)(oldSid)},{$set:{authenticatedAt:new Date(Date.now()-6*60000)}});
   await assert.rejects(switchRole(oldUser,oldSid,{rol:'vendedor',confirmar:true}),{status:403});
   assert.equal((await User.findById(oldUser.id)).roles,undefined);
 });
 await t.test('7.8/ADM-01: sesión vencida no habilita roles; cambios internos invalidan sesiones sin truncar capacidades',async()=>{
   const u=await makeUser(),c=await makeContext(u);
   await Session.updateOne({_id:c.sid},{$set:{expiresAt:new Date(0)}});
   await assert.rejects(switchRole(u,c.sid,{rol:'vendedor',confirmar:true,password}),{status:401});
   assert.equal((await User.findById(u.id)).roles,undefined);
   const fresh=await makeContext(u);await switchRole(u,fresh.sid,{rol:'vendedor',confirmar:true,password});
   await require('../../src/repositories/userRepository').actualizarPorId(u.id,{rol:'cliente'});
   const changed=await User.findById(u.id);assert.deepEqual([...changed.roles],['cliente','vendedor']);
   await assert.rejects(switchRole(changed,fresh.sid,{rol:'vendedor',confirmar:true,password}),{status:401});
   assert.deepEqual([...(await User.findById(u.id)).roles],['cliente','vendedor']);
 });
 await t.test('7.8: OAuth vincula ID interno existente sin duplicar ni modificar referencias comerciales',async()=>{
   const u=await makeUser({rol:'vendedor'}),c=await makeContext(u),p=claim();
   const refs=['solicitudes_apartado','pedidos','productos','clientes','lives'];
   const snapshots=[];
   for(const name of refs){const col=User.db.collection(name),row={_id:new (require('mongoose').Types.ObjectId)(),usuarioId:u._id,vendedorId:u._id,compradorId:u._id,marca:'7.8-preservar'};await col.insertOne(row);snapshots.push([col,row]);}
   const before=await User.countDocuments();assert.deepEqual(await service.linkAccount(await service.prepareLink(p),c),{linked:true});
   assert.equal(await User.countDocuments(),before);assert.equal(String((await Identity.findOne({namespace:p.namespace,openId:p.openId})).usuarioId),u.id);
   const login=await service.authenticate({...p,username:'nombre_cambiado'});assert.equal(String(login._id),u.id);assert.equal(login.rol,'vendedor');assert.equal(login.password,undefined);
   assert.deepEqual(await service.linkAccount(p,c),{linked:true});assert.equal(await Identity.countDocuments({namespace:p.namespace,openId:p.openId}),1);
   for(const [col,row] of snapshots) assert.deepEqual(await col.findOne({_id:row._id}),row);
   const dual=await switchRole(u,c.sid,{rol:'cliente',confirmar:true,password});assert.equal(dual.rol,'cliente');
   assert.ok(await User.exists({_id:u.id,...require('../../src/services/accountRoles').roleFilter('vendedor')}));
   assert.ok(await User.exists({_id:u.id,...require('../../src/services/accountRoles').roleFilter('cliente')}));
 });
 await t.test('7.8: no apropiación por username, sujeto, union ID, revocación o claims inyectados',async()=>{
   const a=await makeUser(),b=await makeUser(),ca=await makeContext(a),cb=await makeContext(b),p=claim({unionId:randomUUID(),unionNamespace:'developer-test'});
   await service.linkAccount(p,ca);
   await assert.rejects(service.linkAccount(p,cb),{status:409});
   await assert.rejects(service.linkAccount({...p,openId:randomUUID()},cb),{status:409});
   await assert.rejects(service.linkAccount({...p,usuarioId:b.id},cb),{status:403});
   await assert.rejects(service.linkAccount({...p,rol:'admin'},cb),{status:403});
   const independent=claim();await service.linkAccount(independent,cb); // mismo username no acredita misma persona
   assert.equal(await Identity.countDocuments({namespace:p.namespace,username:'mismo_username',usuarioId:{$in:[a._id,b._id]}}),2);
   const identity=await Identity.findOne({usuarioId:a.id,namespace:p.namespace});
   await service.revokeIdentity(identity._id,a.id);
   await assert.rejects(service.linkAccount(p,cb),{status:409});await assert.rejects(service.linkAccount(p,ca),{status:409});
 });
 await t.test('7.8: conflicto concurrente conserva un único titular y no crea usuarios',async()=>{
   const a=await makeUser(),b=await makeUser(),ca=await makeContext(a),cb=await makeContext(b),p=claim(),before=await User.countDocuments();
   const results=await Promise.allSettled([service.linkAccount(p,ca),service.linkAccount(p,cb)]);
   assert.equal(results.filter(r=>r.status==='fulfilled').length,1);assert.equal(results.find(r=>r.status==='rejected').reason.status,409);
   assert.equal(await Identity.countDocuments({namespace:p.namespace,openId:p.openId}),1);assert.equal(await User.countDocuments(),before);
 });
 await t.test('7.8: logout, caducidad, baja, verificación pendiente y cambio de clave bloquean vinculación',async()=>{
   for(const action of ['logout','expires','deleted','credential','pending']){
     const u=await makeUser(),c=await makeContext(u),p=claim();
     if(action==='logout')await Session.deleteOne({_id:c.sid});
     if(action==='expires')await Session.updateOne({_id:c.sid},{$set:{expiresAt:new Date(0)}});
     if(action==='deleted')await User.updateOne({_id:u.id},{$set:{deletedAt:new Date()}});
     if(action==='credential')await User.updateOne({_id:u.id},{$set:{credentialVersion:randomUUID()}});
     if(action==='pending')await User.updateOne({_id:u.id},{$set:{emailVerificationRequired:true}});
     await assert.rejects(service.linkAccount(p,c),{status:403});assert.equal(await Identity.countDocuments({openId:p.openId}),0);
   }
   const verified=await makeUser({emailVerificationRequired:true,emailVerifiedAt:new Date()}),vc=await makeContext(verified);
   assert.deepEqual(await service.linkAccount(claim(),vc),{linked:true});
 });
 await t.test('7.8: HTTP exige autenticación local, contraseña y consentimiento; destino viene de sesión',async()=>{
   const express=require('express'),{createOAuthFlow}=require('../../src/services/tiktokOAuthFlow'),{createOAuthRoutes}=require('../../src/routes/tiktokOAuthRoutes');
   const u=await makeUser(),token=await generarToken(u),p=claim();let state=0;
   const flow=createOAuthFlow({enabled:()=>true,publicOrigin:'https://sandbox.test',localOrigin:'http://127.0.0.1:4207',adapter:{begin:()=>({url:'https://provider.test?state=s'+(++state)})},authenticate:()=>{throw Error('login unexpected')},prepareLink:async()=>p,linkAccount:service.linkAccount});
   const app=express();app.use(createOAuthRoutes({flow,enabled:()=>true,publicOrigin:'https://sandbox.test',localOrigin:'http://127.0.0.1:4207'}).local);
   const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
   try {
     const base='http://127.0.0.1:'+server.address().port;
     const post=(path,body,bearer=token,origin='http://127.0.0.1:4207')=>fetch(base+path,{method:'POST',headers:{Origin:origin,Authorization:'Bearer '+bearer,'Content-Type':'application/json'},body:JSON.stringify(body)});
     assert.equal((await post('/link/begin',{autorizar:true,password},'')).status,401);
     assert.equal((await post('/link/begin',{password})).status,403);
     assert.equal((await post('/link/begin',{autorizar:true,password:'wrong'})).status,403);
     assert.equal((await post('/link/begin',{autorizar:true,password},token,'https://evil.test')).status,403);
     const begin=await (await post('/link/begin',{autorizar:true,password,usuarioId:'507f1f77bcf86cd799439099',rol:'admin'})).json();
     const start=flow.start(begin.id),done=await flow.callback({state:new URL(start.url).searchParams.get('state')});
     const data={id:begin.id,secret:begin.secret,proof:done.proof};
     assert.equal(await Identity.countDocuments({openId:p.openId}),0);
     assert.equal((await post('/complete',data)).status,400);
     assert.equal((await post('/link/complete',data)).status,200);
     assert.equal((await post('/link/complete',data)).status,400);
     assert.equal(String((await Identity.findOne({openId:p.openId})).usuarioId),u.id);
   } finally {server.closeAllConnections();await new Promise(r=>server.close(r));}
 });
 await t.test('7.8: cambiar rol por HTTP conserva propiedad e impide acceso cruzado y administrativo',async()=>{
   const u=await makeUser(),other=await makeUser({rol:'vendedor'}),token=await generarToken(u);
   const Product=require('../../src/models/productos');
   const product=await Product.create({vendedorId:other._id,nombre:'Ajeno',precio:25,codigo:'AJENO78'});
   const app=require('../../src/expressApp'),server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
   const call=(path,body)=>fetch('http://127.0.0.1:'+server.address().port+'/api'+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
   try {
     assert.equal((await call('/productos')).status,403);
     const changed=await call('/auth/role',{rol:'vendedor',password,confirmar:true,roles:['admin']});assert.equal(changed.status,200);
     const dto=await changed.json();assert.equal(dto._id,u.id);assert.equal(dto.rol,'vendedor');assert.equal(dto.accountGuard,undefined);assert.equal(dto.credentialVersion,undefined);
     assert.equal((await call('/productos')).status,200);assert.equal((await call('/productos/'+product.id)).status,404);assert.equal((await call('/usuarios')).status,403);
     assert.equal((await call('/auth/role',{rol:'cliente'})).status,200);assert.equal((await call('/productos')).status,403);
     assert.equal((await User.findById(u.id)).rol,'cliente');assert.equal((await Product.findById(product.id)).vendedorId.toString(),other.id);
   } finally {server.closeAllConnections();await new Promise(r=>server.close(r));}
 });
 await t.test('7.8: fallo de auditoría revierte vinculación y mantiene cuenta existente',async()=>{
   const u=await makeUser(),c=await makeContext(u),p=claim(),before=await User.countDocuments();
   const Audit=require('../../src/models/auditoriaIdentidad'),mock=t.mock.method(Audit,'create',async()=>{throw new Error('audit unavailable')});
   try {await assert.rejects(service.linkAccount(p,c),/audit unavailable/);} finally {mock.mock.restore();}
   assert.equal(await Identity.countDocuments({namespace:p.namespace,openId:p.openId}),0);assert.equal(await User.countDocuments(),before);
   assert.equal((await User.findById(u.id)).email,u.email);
 });

 } finally {
   if (previous === undefined) delete process.env.ACCOUNT_ROLE_SWITCHING_ENABLED;
   else process.env.ACCOUNT_ROLE_SWITCHING_ENABLED = previous;
 }
};
