const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
const mongoose = require('mongoose');
const User = require('../src/models/users');
const Identity = require('../src/models/identidadExterna');
const Session = require('../src/models/sesion');
const Audit = require('../src/models/auditoriaIdentidad');
const AdminAudit = require('../src/models/auditoriaAdministrativa');
const Profile = require('../src/models/perfilVendedor');
const credentials = require('../src/services/credentialService');
test('TK-01: registro, reingreso, vinculación y ADM-01 con replica set desechable', { skip: !process.env.MIO_TK01_MONGOD }, async t => {
  const binary = process.env.MIO_TK01_MONGOD;
  assert.ok(path.isAbsolute(binary) && fs.existsSync(binary));
  const tmp=path.resolve(__dirname,'../../tmp');fs.mkdirSync(tmp,{recursive:true});
  const dbpath=fs.mkdtempSync(path.join(tmp,'tk01-mongo-'));
  const database='mio_pruebas_tk01_'+crypto.randomBytes(16).toString('hex');
  const child=spawn(binary,['--dbpath',dbpath,'--port','27199','--bind_ip','127.0.0.1','--replSet','mioTk01','--logpath',path.join(dbpath,'mongod.log')],
    {windowsHide:true,stdio:'ignore',env:{SystemRoot:process.env.SystemRoot,TEMP:process.env.TEMP,TMP:process.env.TMP}});
  let startup,own=false;child.on('error',e=>startup=e);const closed=new Promise(r=>child.once('close',r));
  t.after(async()=>{await mongoose.disconnect();child.kill();await closed;
    const target=path.resolve(dbpath);assert.ok(target.startsWith(tmp+path.sep+'tk01-mongo-'));if(own)fs.rmSync(target,{recursive:true,force:true});});
  for(let i=0;i<30;i++){if(startup)throw startup;try{await mongoose.connect('mongodb://127.0.0.1:27199/'+database+'?directConnection=true',{autoIndex:false,autoCreate:false,serverSelectionTimeoutMS:400});break;}
    catch{if(child.exitCode!==null)throw new Error('Replica TK-01 no pudo iniciar');}}
  assert.equal(mongoose.connection.readyState,1);
  const opts=await mongoose.connection.db.admin().command({getCmdLineOpts:1});assert.equal(path.resolve(opts.parsed.storage.dbPath),dbpath);own=true;
  await mongoose.connection.db.admin().command({replSetInitiate:{_id:'mioTk01',members:[{_id:0,host:'127.0.0.1:27199'}]}});
  let primary=false;for(let i=0;i<100;i++){if((await mongoose.connection.db.admin().command({hello:1})).isWritablePrimary){primary=true;break;}await new Promise(r=>setTimeout(r,100));}assert.ok(primary);
  await mongoose.disconnect();await mongoose.connect('mongodb://127.0.0.1:27199/'+database+'?replicaSet=mioTk01',{autoCreate:false,autoIndex:false});
  for(const model of [User,Identity,Session,Audit,AdminAudit,Profile]){await model.createCollection();await model.createIndexes();}
  process.env.JWT_SECRET='tk01-synthetic-session-secret';process.env.EMAIL_VERIFICATION_LEGACY_MODE='off';
  let on=true;
  const service=require('../src/services/externalIdentityService').createIdentityService({enabled:()=>on,buyerOnly:true,verifyLoginAssertion:async a=>a});
  const claim=(subject=crypto.randomUUID())=>({proveedor:'tiktok',namespace:'tk01-synthetic-app',openId:subject,
    unionNamespace:'tk01-synthetic-developer',unionId:'union-'+subject,nombre:'Perfil autorizado',
    tiktokProfile:{displayName:'Perfil autorizado',avatarUrl:'https://cdn.example.invalid/avatar.png'},
    evidence:{method:'provider_verified',reference:crypto.randomUUID(),verifiedAt:new Date()}});
  const legal={legalAcceptance:require('../src/config/legalConfig').construirAceptacionLegal({terminosAceptados:true})};
  const login=async p=>service.completeLogin(await service.prepareLogin(p),legal);
  const tokens=require('../src/services/sessionService');
  const password='Contraseña local de prueba TK01';
  const hash=await require('../src/services/passwordPolicy').hashPassword(password);
  const local=async(extra={})=>User.create({nombre:'Comprador local',email:crypto.randomUUID()+'@example.invalid',password:hash,
    rol:'cliente',estado:'activo',emailVerifiedAt:new Date(),credentialVersion:credentials.nuevaVersion(),...extra});
  const context=async u=>{const token=await tokens.generarToken(u);const decoded=require('jsonwebtoken').decode(token);return {usuarioId:u.id,sid:decoded.sid,cv:credentials.version(u),token};};
  const access=async token=>{let ok=false;await require('../src/middlewares/authMiddleware')({headers:{authorization:'Bearer '+token}},
    {status:()=>({json(){}})},()=>{ok=true;});return ok;};

  await t.test('el callback preparado no crea cuentas ni sesiones; completar exige objeto verificado original',async()=>{
    const before=await User.countDocuments(),p=claim('first-subject'),prepared=await service.prepareLogin(p);
    assert.equal(await User.countDocuments(),before);assert.equal(await Session.countDocuments(),0);
    await assert.rejects(service.completeLogin({...prepared},legal),{status:403});
    const u=await service.completeLogin(prepared,legal);assert.equal(u.rol,'cliente');assert.equal(u.authenticationMode,'external');
    assert.equal(u.nombre,'Perfil autorizado');assert.ok(u.tiktokProfile.avatarUrl);assert.equal(u.password,undefined);
    assert.equal(u.legalAcceptance.termsVersion,legal.legalAcceptance.termsVersion);
    await assert.rejects(service.completeLogin(prepared,legal),{status:403});
    assert.equal(await User.countDocuments(),before+1);
  });
  await t.test('logout y reingreso conservan ID, actualizan solo perfil autorizado y no duplican',async()=>{
    const p=claim('first-subject'),first=await login(p),sid=require('jsonwebtoken').decode(first.token).sid;
    const before=await User.countDocuments();await require('../src/services/authService').logout(sid,first._id);assert.equal(await access(first.token),false);
    const next=await login({...p,nombre:'Nombre actualizado',tiktokProfile:{displayName:'Nombre actualizado'}});
    assert.equal(String(next._id),String(first._id));assert.equal(next.nombre,'Nombre actualizado');assert.equal(await User.countDocuments(),before);
    assert.equal(await access(next.token),true);assert.doesNotMatch(JSON.stringify(next),/first-subject|union-first|openId|credentialVersion|password/);
  });
  await t.test('igual nombre público no fusiona sujetos; alta concurrente no duplica cuentas',async()=>{
    const a=await login(claim()),b=await login(claim());assert.notEqual(String(a._id),String(b._id));
    const p=claim('parallel-subject');await Promise.allSettled([login(p),login({...p,evidence:{...p.evidence,reference:crypto.randomUUID()}})]);
    assert.equal(await Identity.countDocuments({openId:p.openId}),1);
    const i=await Identity.findOne({openId:p.openId});assert.equal(await User.countDocuments({_id:i.usuarioId}),1);
  });
  await t.test('vincula comprador local verificado conservando contraseña, nombre, ID y referencias',async()=>{
    const u=await local(),c=await context(u),p=claim('local-linked');
    await require('../src/services/accountService').reauthenticate(u,password);
    await assert.rejects(require('../src/services/accountService').reauthenticate(u,'incorrecta'),{status:403});
    const doc={_id:new mongoose.Types.ObjectId(),compradorId:u._id,vendedorId:new mongoose.Types.ObjectId(),estado:'confirmada',precio:321};
    await mongoose.connection.db.collection('solicitudes_apartado').insertOne(doc);
    const before=await User.countDocuments();assert.deepEqual(await service.linkAccount(await service.prepareLink(p),c),{linked:true});
    const logged=await login(p);assert.equal(String(logged._id),u.id);assert.equal(logged.nombre,u.nombre);assert.equal(await User.countDocuments(),before);
    assert.equal((await User.findById(u.id).select('+password')).password,hash);
    assert.deepEqual(await mongoose.connection.db.collection('solicitudes_apartado').findOne({_id:doc._id}),doc);
    assert.deepEqual(require('../src/services/accountRoles').roles(await User.findById(u.id)),['cliente']);
    await assert.rejects(service.linkAccount(await service.prepareLink(claim('another-subject')),c),{status:409});
    const other=await local();await assert.rejects(service.linkAccount(await service.prepareLink(p),await context(other)),{status:409});
  });
  await t.test('vendedores, administradores y capacidades multirrol no se convierten en compradores OAuth',async()=>{
    for(const extra of [{rol:'vendedor'},{rol:'admin'},{rol:'cliente',roles:['cliente','vendedor']},{emailVerifiedAt:null}]){
      const u=await local(extra),c=await context(u);await assert.rejects(service.linkAccount(await service.prepareLink(claim()),c),{status:403});
      assert.equal(await Identity.countDocuments({usuarioId:u._id}),0);
    }
    const seller=await local({rol:'vendedor'}),p=claim('historical-seller');
    await Identity.create({usuarioId:seller._id,proveedor:p.proveedor,namespace:p.namespace,openId:p.openId,linkedAt:new Date(),verifiedAt:new Date(),verificationMethod:'provider_verified',status:'verified'});
    await assert.rejects(login(p),{status:403});
  });
  await t.test('ADM-01 revoca acceso TikTok; restricción no cambia titularidad ni requiere desvincular',async()=>{
    const p=claim('restricted'),u=await login(p),actor=await local({rol:'admin'}),c=await context(actor);
    await require('../src/services/adminAccountService').act(String(u._id),'bloquear',{motivo:'Bloqueo sintético para TK-01'},{id:actor.id,sid:c.sid});
    assert.equal(await access(u.token),false);await assert.rejects(login(p),{status:403});
    const i=await Identity.findOne({openId:p.openId});assert.equal(i.status,'verified');assert.equal(String(i.usuarioId),String(u._id));
    assert.equal(await AdminAudit.countDocuments({usuarioId:u._id,accion:'bloquear'}),1);
  });
  await t.test('sin aceptación, con perfil vencido o auditoría fallida no se registra un comprador parcial',async t=>{
    const p=claim('no-consent'),before=await User.countDocuments();await assert.rejects(service.completeLogin(await service.prepareLogin(p)),{status:400});
    assert.equal(await User.countDocuments(),before);
    const prepared=await service.prepareLogin(claim());on=false;await assert.rejects(service.completeLogin(prepared,legal),{status:503});on=true;
    const mock=t.mock.method(Audit,'create',async()=>{throw new Error('Fallo sintético de auditoría');});
    await assert.rejects(login(claim('rollback-subject')));mock.mock.restore();
    assert.equal(await User.countDocuments(),before);assert.equal(await Identity.countDocuments({openId:'rollback-subject'}),0);
    const original=Audit.create.bind(Audit);
    const expiry=t.mock.method(Audit,'create',async(...args)=>{const result=await original(...args);on=false;return result;});
    await assert.rejects(login(claim('expired-during-write')),{status:503});expiry.mock.restore();on=true;
    assert.equal(await User.countDocuments(),before);assert.equal(await Identity.countDocuments({openId:'expired-during-write'}),0);
  });
  await t.test('contrato previo authenticate continúa reutilizable sin habilitar LIVE ni multirrol',async()=>{
    const legacy=require('../src/services/externalIdentityService').createIdentityService({enabled:()=>true,verifyLoginAssertion:async a=>a});
    const p=claim('legacy-contract'),first=await legacy.authenticate(p),next=await legacy.authenticate({...p});
    assert.equal(String(first._id),String(next._id));assert.equal(first.rol,'cliente');
    assert.equal(await Identity.countDocuments({openId:p.openId}),1);
  });
  await t.test('beta Render: correos autorizados, sesiones previas revocadas lógicamente y Sandbox sin habilitar compras externas',async t=>{
    const buyer=await local(),seller=await local({rol:'vendedor'}),admin=await local({rol:'admin'}),outsider=await local(),outsideAdmin=await local({rol:'admin'});
    const old=await context(outsider),oldAdmin=await context(outsideAdmin);
    const prior=await login(claim('beta-prior-sandbox'));
    const previous={...process.env};t.after(()=>{for(const k of Object.keys(process.env))if(!(k in previous))delete process.env[k];Object.assign(process.env,previous);});
    Object.assign(process.env,{MIO_BETA_PROFILE:'render-sandbox',MIO_BETA_ALLOWED_EMAILS:[buyer.email,seller.email,admin.email].join(','),TIKTOK_CLIENT_KEY:'tk01-synthetic-app'});
    const authService=require('../src/services/authService');
    for(const u of [buyer,seller,admin]){
      const logged=await authService.login({email:u.email,password});assert.ok(logged.token);assert.equal(await access(logged.token),true);
    }
    const sessionsBefore=await Session.countDocuments();
    assert.equal(await tokens.generarToken(outsider),null);assert.equal(await Session.countDocuments(),sessionsBefore);
    assert.equal(await access(old.token),false);assert.equal(await access(oldAdmin.token),false);
    await assert.rejects(authService.login({email:outsider.email,password}),{status:401});
    const usersBefore=await User.countDocuments();
    await assert.rejects(authService.registrar({nombre:'No autorizado',email:'outside-beta@example.invalid',password,rol:'cliente'}),{status:403});
    assert.equal(await User.countDocuments(),usersBefore);
    await assert.rejects(service.linkAccount(await service.prepareLink(claim('beta-forbidden-link')),old),{status:403});
    assert.equal(await Identity.countDocuments({openId:'beta-forbidden-link'}),0);
    assert.equal(await access(prior.token),true);
    process.env.TIKTOK_CLIENT_KEY='other-sandbox';assert.equal(await access(prior.token),false);
    process.env.TIKTOK_CLIENT_KEY='tk01-synthetic-app';
    const p=claim('beta-real-flow'),first=await login(p),again=await login(p);
    assert.equal(String(first._id),String(again._id));assert.equal(await access(first.token),true);
    await assert.rejects(require('../src/services/comercioPolicy').localBuyer(first._id),{status:403});
    const allowed=await context(buyer);process.env.MIO_BETA_ALLOWED_EMAILS=admin.email;
    assert.equal(await access(allowed.token),false);
    process.env.MIO_BETA_ALLOWED_EMAILS='';assert.equal(await access(first.token),false);
  });
  await t.test('OAuth comprador/vendedor: alta separada, reingreso, vinculación y rechazo de cambio o elevación de rol',async t=>{
    const both=require('../src/services/externalIdentityService').createIdentityService({enabled:()=>on,allowedRoles:['cliente','vendedor'],verifyLoginAssertion:async a=>a});
    const signIn=async(p,rol)=>both.completeLogin(await both.prepareLogin(p),{...legal,...(rol===undefined?{}:{rol})});
    const previous={...process.env};t.after(()=>{for(const k of Object.keys(process.env))if(!(k in previous))delete process.env[k];Object.assign(process.env,previous);});
    const seller=await local({rol:'vendedor'});
    Object.assign(process.env,{MIO_BETA_PROFILE:'render-sandbox',MIO_BETA_ALLOWED_EMAILS:seller.email,TIKTOK_CLIENT_KEY:'tk01-synthetic-app'});
    const sellerClaim=claim('seller-signup'),buyerClaim=claim('buyer-signup');
    const first=await signIn(sellerClaim,'vendedor'),buyer=await signIn(buyerClaim,'cliente');
    assert.equal(first.rol,'vendedor');assert.equal(buyer.rol,'cliente');assert.equal(await access(first.token),true);
    const again=await signIn(sellerClaim);assert.equal(String(again._id),String(first._id));assert.equal(again.rol,'vendedor');
    const usersBefore=await User.countDocuments(),auditsBefore=await Audit.countDocuments();
    await assert.rejects(signIn(sellerClaim,'cliente'),{status:409});await assert.rejects(signIn(buyerClaim,'vendedor'),{status:409});
    for(const role of ['admin',['vendedor'],null])await assert.rejects(signIn(claim(),role),{status:400});
    assert.equal(await User.countDocuments(),usersBefore);assert.equal(await Audit.countDocuments(),auditsBefore);
    assert.equal((await User.findById(first._id)).rol,'vendedor');
    const profile=await Profile.create({vendedorId:seller._id,activo:true,nombrePublico:'Tienda conservada'});
    const c={...await context(seller),rol:'vendedor'},p=claim('seller-local-link');
    await both.linkAccount(await both.prepareLink(p),c);
    const linked=await signIn(p);assert.equal(String(linked._id),seller.id);assert.equal(linked.rol,'vendedor');
    assert.equal((await User.findById(seller._id).select('+password')).password,hash);
    assert.equal((await Profile.findById(profile._id)).nombrePublico,'Tienda conservada');
    await assert.rejects(both.linkAccount(await both.prepareLink(claim('second-seller-identity')),c),{status:409});
    await assert.rejects(both.linkAccount(await both.prepareLink(buyerClaim),c),{status:409});
    await assert.rejects(both.linkAccount(await both.prepareLink(claim()),{...c,rol:'cliente'}),{status:409});
    assert.equal(await Identity.countDocuments({usuarioId:seller._id}),1);
    const concurrent=claim('role-race'),beforeRace=await User.countDocuments();
    const results=await Promise.allSettled([signIn(concurrent,'cliente'),signIn(concurrent,'vendedor')]);
    assert.equal(results.filter(r=>r.status==='fulfilled').length,1);assert.equal(await User.countDocuments(),beforeRace+1);
    assert.equal(await Identity.countDocuments({openId:concurrent.openId}),1);
  });
});
