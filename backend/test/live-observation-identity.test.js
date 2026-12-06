const {test,afterEach,mock}=require('node:test');
const assert=require('node:assert/strict');
const identities=require('../src/live/observationIdentity');
const User=require('../src/models/users'),Session=require('../src/models/sesion'),Identity=require('../src/models/identidadExterna');
const seller='507f1f77bcf86cd799439101',sid='507f1f77bcf86cd799439102',iid='507f1f77bcf86cd799439103';
const actor={_id:seller,rol:'vendedor',liveSessionId:sid};
const query=value=>({session:async()=>value,select(){return this;}});
afterEach(()=>mock.restoreAll());
function fixture(){
  const state={user:{_id:seller,rol:'vendedor',estado:'activo',credentialVersion:'cv'},
    login:{_id:sid,externalIdentityId:iid,identityRevision:2},
    identity:{_id:iid,revision:2,username:'verified.seller',usernameHistory:[],save:async()=>{state.saved++;}},saved:0};
  mock.method(require('../src/config/liveObservationConfig'),'access',()=>true);
  mock.method(require('../src/config/renderBetaConfig'),'accountAllowed',()=>true);
  mock.method(require('../src/config/renderBetaConfig'),'identityScope',()=>({proveedor:'tiktok',namespace:'app'}));
  mock.method(User,'findById',()=>query(state.user));
  mock.method(Session,'findOne',filter=>{
    assert.equal(filter._id,sid);assert.equal(filter.usuarioId,seller);assert.equal(filter.credentialVersion,'cv');assert.ok(filter.expiresAt.$gt instanceof Date);
    return query(state.login);
  });
  mock.method(Identity,'findOne',filter=>{
    assert.equal(filter._id,iid);assert.equal(filter.usuarioId,seller);assert.equal(filter.proveedor,'tiktok');assert.equal(filter.namespace,'app');
    assert.equal(filter.status,'verified');assert.equal(filter.revokedAt,null);assert.equal(filter.revision,2);
    if(filter.openId!==undefined)return query(filter.openId==='same-subject'?state.identity:null);
    assert.equal(filter.verificationMethod,'provider_verified');return query(state.identity);
  });
  return state;
}
test('resuelve ID MIO/sesión/vínculo exactos en backend; username no viene del cliente ni del perfil visible',async()=>{
  const f=fixture();const context=await identities.resolve({...actor,handle:'victim',username:'victim'});
  assert.equal(context.handle,'verified.seller');assert.equal(context.identityId,iid);assert.equal(context.sid,sid);
  f.identity.username=undefined;assert.equal((await identities.resolve(actor)).handle,null);
  f.identity.username='https://invalid';assert.equal((await identities.resolve(actor)).handle,null);
  for(const a of [{...actor,rol:'cliente'},{...actor,liveSessionId:undefined},{...actor,_id:'invalid'}]) await assert.rejects(identities.resolve(a),{status:403});
});
test('rechaza vínculo revocado/ajeno/otra aplicación, sesión ausente/local/rol diferente y cuenta suspendida',async()=>{
  const f=fixture();f.identity=null;await assert.rejects(identities.resolve(actor),{status:403});
  f.login=null;await assert.rejects(identities.resolve(actor),{status:403});
  f.login={_id:sid};await assert.rejects(identities.resolve(actor),{status:403});
  f.login={_id:sid,externalIdentityId:iid,activeRole:'cliente'};await assert.rejects(identities.resolve(actor),{status:403});
  f.user.estado='suspendido';await assert.rejects(identities.resolve(actor),{status:403});
});
test('perfil OAuth solo actualiza username del mismo sujeto; conserva usuario, vínculo y sesión con guardas transaccionales',async()=>{
  const f=fixture();
  mock.method(require('mongoose').connection,'transaction',async fn=>fn('synthetic-transaction'));
  mock.method(User,'updateOne',(filter,update,options)=>{assert.equal(filter.credentialVersion,'cv');assert.equal(filter.estado,'activo');assert.equal(update.$inc.accountGuard,1);assert.equal(options.session,'synthetic-transaction');return {matchedCount:1};});
  mock.method(Session,'updateOne',(filter,update)=>{assert.equal(filter.externalIdentityId,iid);assert.equal(filter.identityRevision,2);assert.equal(filter.credentialVersion,'cv');assert.ok(filter.expiresAt.$gt);assert.equal(update.$inc.accountGuard,1);return {matchedCount:1};});
  mock.method(require('../src/models/auditoriaIdentidad'),'create',async()=>{});
  const authorization=identities.profileAuthorization({clientKey:'app',clientSecret:'synthetic',developer:'developer',redirectUri:'https://mio-api-ahq2.onrender.com/auth/tiktok/callback'},()=>true);
  assert.deepEqual(authorization.adapter.scopes,['user.info.basic','user.info.profile']);
  const context=await identities.resolve(actor);
  const claim={clientKey:'app',openId:'same-subject',username:'new.username',provenance:'tiktok-oauth'};
  for(const bad of [{...claim,openId:'other-subject'},{...claim,openId:undefined},{...claim,openId:''},{...claim,clientKey:'other-app'},{...claim,username:'https://bad'},{...claim,provenance:'client'}]) await assert.rejects(authorization.complete(bad,context),{status:403});
  assert.equal(f.saved,0);
  assert.deepEqual(await authorization.complete(claim,context),{profileAuthorized:true});
  assert.equal(f.saved,1);assert.equal(f.identity.username,'new.username');assert.equal(f.identity._id,iid);assert.equal(f.identity.revision,2);
  f.login=null;await assert.rejects(authorization.complete(claim,context),{status:403});
});

test('reservas LIVE bloquean cuenta, sesión e identidad dentro de la misma transacción',async()=>{
  fixture();const session={inTransaction:()=>true};let deny='';
  mock.method(require('../src/config/liveObservationConfig'),'reservationsReady',()=>true);
  for(const [name,model] of [['user',User],['session',Session],['identity',Identity]])mock.method(model,'updateOne',(filter,update,options)=>{
    assert.equal(options.session,session);assert.ok(update.$inc);return {matchedCount:deny===name?0:1};
  });
  assert.equal((await identities.resolve(actor,{session})).identityId,iid);
  for(const name of ['user','session','identity']){deny=name;await assert.rejects(identities.resolve(actor,{session}),{status:403});}
});
