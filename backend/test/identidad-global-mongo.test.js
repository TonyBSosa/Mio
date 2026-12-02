const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
const { randomUUID } = require('node:crypto');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const User = require('../src/models/users');
const Identity = require('../src/models/identidadExterna');
const Sender = require('../src/models/emisorExterno');
const Owner = require('../src/models/titularEmisor');
const Audit = require('../src/models/auditoriaIdentidad');
const Sesion = require('../src/models/sesion');
const Cliente = require('../src/models/clientes');
const Live = require('../src/models/lives');
const proteger = require('../src/middlewares/authMiddleware');
const { createIdentityService } = require('../src/services/externalIdentityService');
const { prepareIdentityIndexes } = require('../src/services/identityIndexes');
const auth = require('../src/services/authService');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const proof = (method = 'provider_verified') => ({ method, reference: randomUUID(), verifiedAt: new Date() });
// Adaptadores exclusivamente de test: ninguna ruta del servidor los instancia.
const service = createIdentityService({ enabled: () => true,
  verifyLoginAssertion: async claim => claim, verifySenderLink: async claim => claim });
const claim = (extra = {}) => ({ proveedor: 'tiktok', namespace: 'test-app-a', openId: randomUUID(),
  username: 'cuenta_prueba', evidence: proof(), ...extra });
async function access(token) {
  let ok = false;
  const response = { status() { return this; }, json() { return this; } };
  await proteger({ headers: { authorization: `Bearer ${token}` } }, response, () => { ok = true; });
  return ok;
}
test('Identidad global: MongoDB real aislado y proveedores SIMULADOS', { skip: !process.env.MIO_IDENTITY_MONGOD }, async t => {
  await new Promise((resolve, reject) => {
    const server = net.createServer(); server.once('error', reject);
    server.listen(27195, '127.0.0.1', () => server.close(resolve));
  });
  process.env.JWT_SECRET = 'test-only-identity-not-a-production-key';
  const parent = path.resolve(__dirname, '../../.local'); fs.mkdirSync(parent, { recursive: true });
  const dbpath = fs.mkdtempSync(path.join(parent, 'identity-mongo-'));
  const proc = spawn(process.env.MIO_IDENTITY_MONGOD, ['--dbpath', dbpath, '--bind_ip', '127.0.0.1',
    '--port', '27195', '--replSet', 'mioIdentityTest', '--logpath', path.join(dbpath, 'mongo.log')],
  { windowsHide: true, stdio: 'ignore' });
  let launchError; proc.once('error', e => { launchError = e; });
  const closed = new Promise(r => proc.once('close', r));
  t.after(async () => { await mongoose.disconnect(); if (proc.exitCode === null) proc.kill(); await closed; });
  for (let n = 0; n < 40; n++) {
    if (launchError) throw launchError;
    try { await mongoose.connect('mongodb://127.0.0.1:27195/mio_pruebas_identidad?directConnection=true',
      { autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 500 }); break; } catch { await sleep(100); }
  }
  assert.equal(mongoose.connection.readyState, 1);
  const db = mongoose.connection.db;
  assert.equal(path.resolve((await db.admin().command({ getCmdLineOpts: 1 })).parsed.storage.dbPath), dbpath);
  await db.admin().command({ replSetInitiate: { _id: 'mioIdentityTest', members: [{ _id: 0, host: '127.0.0.1:27195' }] } });
  for (let n = 0; n < 100 && !(await db.admin().command({ hello: 1 })).isWritablePrimary; n++) await sleep(100);
  assert.equal((await db.admin().command({ hello: 1 })).isWritablePrimary, true);
  await User.createCollection();
  const legacyId = new mongoose.Types.ObjectId();
  await User.collection.insertOne({ _id: legacyId, nombre: 'Historico', email: 'historico@example.invalid',
    password: await require('bcryptjs').hash('Clave historica segura 2026', 10), rol: 'cliente', estado: 'activo' });
  await User.collection.createIndex({ email: 1 }, { name: 'email_1', unique: true });
  await t.test('indice parcial sustituye restriccion antigua sin alterar documentos', async () => {
    const before = await User.collection.findOne({ _id: legacyId });
    assert.equal((await prepareIdentityIndexes(db)).legacyIndexReplaced, true);
    assert.deepEqual(await User.collection.findOne({ _id: legacyId }), before);
    assert.equal((await prepareIdentityIndexes(db)).legacyIndexReplaced, false);
    const indexes = await User.collection.indexes();
    assert.equal(indexes.some(i => i.name === 'email_1'), false);
    await assert.rejects(User.collection.insertOne({ email: before.email }), { code: 11000 });
  });
  for (const model of [Identity, Sender, Owner, Audit, Sesion, Cliente, Live]) {
    await model.createCollection(); await model.createIndexes();
  }
  await t.test('cuentas historicas conservan login, ID y sesiones sin version', async () => {
    const login = await auth.login({ email: 'historico@example.invalid', password: 'Clave historica segura 2026' });
    assert.equal(String(login._id), String(legacyId)); assert.equal(await access(login.token), true);
    const session = await Sesion.create({ usuarioId: legacyId, expiresAt: new Date(Date.now() + 60000) });
    assert.equal(await access(jwt.sign({ id: legacyId, sid: session.id }, process.env.JWT_SECRET)), true);
  });
  await t.test('registro convencional no admite email o password ausentes ni modo externo inyectado', async () => {
    await assert.rejects(auth.registrar({ nombre: 'Prueba', authenticationMode: 'external' }), { status: 400 });
    assert.ok(new User({ nombre: 'Prueba', rol: 'cliente' }).validateSync());
    await assert.rejects(auth.registrar({ nombre: 'Prueba', email: 'local@example.invalid' }));
  });
  let a, b, c;
  await t.test('dos cuentas externas sin email, password ni verificacion de correo ficticios', async () => {
    a = claim(); b = claim({ username: 'otra_cuenta' });
    const first = await service.authenticate(a), second = await service.authenticate(b);
    a.user = first._id; b.user = second._id;
    assert.notEqual(String(a.user), String(b.user));
    const raw = await User.collection.findOne({ _id: a.user });
    assert.equal(raw.email, undefined); assert.equal(raw.password, undefined);
    assert.equal(raw.emailVerifiedAt, null); assert.equal(raw.rol, 'cliente');
    assert.equal(await access(first.token), true);
    assert.equal((await Identity.findOne({ usuarioId: a.user })).verificationMethod, 'provider_verified');
  });
  // Evita reenviar el campo de prueba `user` como dato del proveedor.
  const assertion = obj => { const { user, ...rest } = obj; return rest; };
  await t.test('sujeto estable conserva cuenta ante cambios de username e historial', async () => {
    const result = await service.authenticate({ ...assertion(a), username: 'nuevo_nombre', evidence: proof() });
    assert.equal(String(result._id), String(a.user));
    const identity = await Identity.findOne({ usuarioId: a.user });
    assert.equal(identity.username, 'nuevo_nombre'); assert.equal(identity.usernameHistory[0].username, 'cuenta_prueba');
    assert.equal((await service.authenticate(assertion(a)))._id.toString(), a.user.toString());
    assert.equal(await Identity.countDocuments({ usuarioId: a.user }), 1);
  });
  await t.test('username coincidente no fusiona cuentas; proveedores y namespaces no colisionan', async () => {
    c = await service.authenticate(claim({ openId: a.openId, namespace: 'test-app-b' }));
    const google = await service.authenticate(claim({ proveedor: 'google', openId: a.openId }));
    assert.notEqual(String(c._id), String(a.user));
    assert.notEqual(String(google._id), String(a.user));
  });
  await t.test('Union ID requiere namespace y no autoriza fusion automatica entre apps', async () => {
    const unionId = randomUUID();
    await assert.rejects(service.authenticate(claim({ unionId })), { status: 400 });
    await service.authenticate(claim({ unionId, unionNamespace: 'developer-a' }));
    await assert.rejects(service.authenticate(claim({ unionId, unionNamespace: 'developer-a', namespace: 'test-app-b' })), { status: 409 });
    await service.authenticate(claim({ unionId, unionNamespace: 'developer-b' }));
  });
  await t.test('Union ID posterior se conserva y rechaza cambios contradictorios', async () => {
    const later = claim(); const result = await service.authenticate(later);
    const union = { unionId: randomUUID(), unionNamespace: 'developer-later' };
    await service.authenticate({ ...later, ...union });
    const identity = await Identity.findOne({ usuarioId: result._id }).select('+unionId');
    assert.equal(identity.unionNamespace, union.unionNamespace); assert.equal(identity.unionId, union.unionId);
    await assert.rejects(service.authenticate({ ...later, ...union, unionId: randomUUID() }), { status: 409 });
  });
  await t.test('unicidad Mongo impide dos titulares del mismo Open ID incluso revocado', async () => {
    const original = await Identity.findOne({ usuarioId: a.user }).select('+openId +unionId').lean();
    const { _id, ...copy } = original;
    await assert.rejects(Identity.create({ ...copy, usuarioId: b.user }), { code: 11000 });
  });
  await t.test('altas externas concurrentes no dejan cuentas huerfanas ni identidades duplicadas', async () => {
    const simultaneous = claim(); const before = await User.countDocuments();
    const results = await Promise.allSettled([service.authenticate(simultaneous), service.authenticate(simultaneous)]);
    assert.ok(results.some(r => r.status === 'fulfilled'));
    for (const r of results.filter(r => r.status === 'rejected')) assert.equal(r.reason.status, 409);
    assert.equal(await Identity.countDocuments({ openId: simultaneous.openId }), 1);
    assert.equal(await User.countDocuments(), before + 1);
  });
  await t.test('sin verificador, evidencia, habilitacion o con rol/usuario destino falla cerrado', async () => {
    await assert.rejects(createIdentityService().authenticate(a), { status: 503 });
    await assert.rejects(createIdentityService({ enabled: () => true }).authenticate(a), { status: 503 });
    for (const change of [{ evidence: undefined }, { evidence: proof('manual_verified') }, { rol: 'admin' }, { usuarioId: b.user }])
      await assert.rejects(service.authenticate(claim(change)), { status: 403 });
    assert.ok(new User({ nombre: 'Prueba', authenticationMode: 'external', rol: 'admin' }).validateSync());
  });
  await t.test('login y recuperacion locales no activan credenciales de cuenta externa', async () => {
    await assert.rejects(auth.login({ email: 'externo@example.invalid', password: 'Clave cualquiera 2026' }), { status: 401 });
    const repo = require('../src/repositories/userRepository');
    assert.equal(await repo.actualizarPorId(a.user, { password: 'prohibida' }), null);
    assert.equal(await repo.actualizarPorId(a.user, { rol: 'vendedor' }), null);
    await User.updateOne({ _id: a.user }, { $set: { email: 'externo@example.invalid' } });
    let mails = 0; const mail = t.mock.method(require('../src/services/correoService'), 'enviarRecuperacion', async () => { mails++; });
    await require('../src/services/recuperacionService').procesar('externo@example.invalid');
    assert.equal(mails, 0); mail.mock.restore();
    assert.equal(await require('../src/models/recuperacion').countDocuments({ usuarioId: a.user }), 0);
  });
  const sellerA = await User.create({ nombre: 'Tienda A', email: 'a@example.invalid', password: 'solo-fixture-hash', rol: 'vendedor' });
  const sellerB = await User.create({ nombre: 'Tienda B', email: 'b@example.invalid', password: 'solo-fixture-hash', rol: 'vendedor' });
  const liveA = await Live.create({ vendedorId: sellerA._id, nombre: 'Live sintetico' });
  let senderA, senderB;
  const source = { plataforma: 'tiktok', namespace: 'webcast', externalId: randomUUID(), usernameObserved: 'nuevo_nombre' };
  await t.test('emisor comercial sin cuenta: observacion minima e idempotente', async () => {
    const count = await User.countDocuments();
    senderA = await service.observePurchaseSender({ ...source, liveId: liveA._id }, sellerA._id);
    assert.equal(senderA.status, 'unlinked'); assert.equal(senderA.usuarioId, undefined);
    const again = await service.observePurchaseSender({ ...source, liveId: liveA._id }, sellerA._id);
    assert.equal(String(again._id), String(senderA._id)); assert.equal(await User.countDocuments(), count);
    senderB = await service.observePurchaseSender(source, sellerB._id);
  });
  await t.test('vendedor no consulta ni observa LIVE ajeno; comprador no es vendedor', async () => {
    await assert.rejects(service.getSender(senderA._id, sellerB._id), { status: 404 });
    await assert.rejects(service.observePurchaseSender({ ...source, liveId: liveA._id }, sellerB._id), { status: 404 });
    await assert.rejects(service.observePurchaseSender(source, a.user), { status: 403 });
  });
  const binding = (sender, seller, user) => ({ senderId: sender._id, vendedorId: seller._id, usuarioId: user,
    ...source, evidence: proof('verified_challenge') });
  await t.test('username o evidencia en otro contexto nunca asocia un emisor', async () => {
    await assert.rejects(service.linkSender(senderA._id, sellerA._id, { username: a.username }), { status: 403 });
    await assert.rejects(service.linkSender(senderA._id, sellerA._id, binding(senderB, sellerB, a.user)), { status: 403 });
    await assert.rejects(service.linkSender(senderA._id, sellerB._id, binding(senderA, sellerA, a.user)), { status: 404 });
  });
  await t.test('asociacion y revocacion atomicas con auditoria y sin fusion de reservas', async () => {
    await service.linkSender(senderA._id, sellerA._id, binding(senderA, sellerA, a.user));
    const linked = await Sender.findById(senderA._id); assert.equal(linked.status, 'linked');
    assert.equal(await Audit.countDocuments({ targetId: senderA._id, action: 'sender_linked' }), 1);
    await service.revokeSender(senderA._id, sellerA._id);
    assert.equal((await Sender.findById(senderA._id)).status, 'revoked');
    assert.equal(await Audit.countDocuments({ targetId: senderA._id, action: 'sender_revoked' }), 1);
    await assert.rejects(service.linkSender(senderA._id, sellerA._id, binding(senderA, sellerA, b.user)), { status: 409 });
  });
  await t.test('titularidad global evita apropiacion desde otra tienda', async () => {
    await assert.rejects(service.linkSender(senderB._id, sellerB._id, binding(senderB, sellerB, b.user)), { status: 409 });
    await service.linkSender(senderB._id, sellerB._id, binding(senderB, sellerB, a.user));
    assert.equal(String((await Sender.findById(senderB._id)).usuarioId), String(a.user));
  });
  await t.test('asociaciones contradictorias simultaneas entre tiendas: un solo titular', async () => {
    const externalId = randomUUID();
    const left = await service.observePurchaseSender({ ...source, externalId }, sellerA._id);
    const right = await service.observePurchaseSender({ ...source, externalId }, sellerB._id);
    const results = await Promise.allSettled([
      service.linkSender(left._id, sellerA._id, { ...binding(left, sellerA, a.user), externalId }),
      service.linkSender(right._id, sellerB._id, { ...binding(right, sellerB, b.user), externalId }),
    ]);
    assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
    assert.equal(results.find(r => r.status === 'rejected').reason.status, 409);
    assert.equal(await Owner.countDocuments({ externalId }), 1);
    assert.equal(await Sender.countDocuments({ externalId, status: 'linked' }), 1);
  });
  await t.test('un comprador con dos contactos de vendedor sin duplicar cuenta ni exponer el otro contacto', async () => {
    await Cliente.create([{ usuarioId: a.user, vendedorId: sellerA._id, nombre: 'Comprador A' },
      { usuarioId: a.user, vendedorId: sellerB._id, nombre: 'Comprador B' }]);
    const clientService = require('../src/services/clienteService');
    const own = await clientService.listarClientes(sellerA._id); assert.equal(own.length, 1);
    const other = await Cliente.findOne({ vendedorId: sellerB._id, usuarioId: a.user });
    await assert.rejects(clientService.obtenerClientePorId(other._id, sellerA._id), { status: 404 });
    await assert.rejects(Cliente.create({ usuarioId: a.user, vendedorId: sellerA._id, nombre: 'Duplicado' }), { code: 11000 });
  });
  await t.test('fallo de auditoria revierte la asociacion completa', async () => {
    const sender = await service.observePurchaseSender({ ...source, externalId: randomUUID() }, sellerA._id);
    const attempt = { ...binding(sender, sellerA, a.user), externalId: await Sender.findById(sender._id).select('+externalId').then(s => s.externalId) };
    const mock = t.mock.method(Audit, 'create', async () => { throw new Error('fallo sintetico'); });
    await assert.rejects(service.linkSender(sender._id, sellerA._id, attempt), /fallo sintetico/); mock.mock.restore();
    assert.equal((await Sender.findById(sender._id)).status, 'unlinked');
    assert.equal(await Owner.countDocuments({ externalId: attempt.externalId }), 0);
  });
  await t.test('fallo de auditoria de alta no deja comprador ni identidad parcial', async () => {
    const before = await User.countDocuments(), attempt = claim();
    const mock = t.mock.method(Audit, 'create', async () => { throw new Error('auditoria no disponible'); });
    await assert.rejects(service.authenticate(attempt), /auditoria no disponible/); mock.mock.restore();
    assert.equal(await User.countDocuments(), before);
    assert.equal(await Identity.countDocuments({ openId: attempt.openId }), 0);
  });
  await t.test('revocar identidad durante emision impide entregar una sesion utilizable', async () => {
    const attempt = claim(); const first = await service.authenticate(attempt);
    const identity = await Identity.findOne({ usuarioId: first._id });
    const original = Sesion.create.bind(Sesion);
    const mock = t.mock.method(Sesion, 'create', async data => {
      await service.revokeIdentity(identity._id, first._id);
      return original(data);
    });
    await assert.rejects(service.authenticate(attempt), { status: 401 }); mock.mock.restore();
    assert.equal(await access(first.token), false);
  });
  await t.test('sesiones comparten JWT/MIO; revocacion, expiracion y baja invalidan acceso', async () => {
    const first = await service.authenticate(assertion(a));
    assert.equal(await access(first.token), true);
    const identity = await Identity.findOne({ usuarioId: a.user });
    await assert.rejects(service.revokeIdentity(identity._id, b.user), { status: 404 });
    await service.revokeIdentity(identity._id, a.user);
    assert.equal(await access(first.token), false);
    await assert.rejects(service.authenticate(assertion(a)), { status: 403 });
    const other = await service.authenticate(assertion(b));
    const decoded = jwt.verify(other.token, process.env.JWT_SECRET);
    await Sesion.updateOne({ _id: decoded.sid }, { $set: { expiresAt: new Date(0) } });
    assert.equal(await access(other.token), false);
    const again = await service.authenticate(assertion(b));
    await require('../src/repositories/userRepository').actualizarPorId(b.user, { estado: 'inactivo' });
    assert.equal(await access(again.token), false);
  });
  await t.test('serializacion no expone identificadores de proveedor ni evidencias', async () => {
    const identity = await Identity.findOne({ usuarioId: a.user }).select('+openId +unionId');
    assert.equal(identity.toJSON().openId, undefined);
    assert.equal((await Sender.findById(senderA._id).select('+externalId')).toJSON().externalId, undefined);
  });
  await t.test('7.6: adaptador OAuth -> identidad global -> sesión MIO sin credenciales locales',async()=>{
    const {TikTokLogin}=require('../src/services/tiktokLoginAdapter');
    const adapter=new TikTokLogin({clientKey:'sandbox-test-app',clientSecret:'not-real-secret',developer:'sandbox-test-dev',redirectUri:'https://sandbox.test/auth/tiktok/callback',fetcher:async url=>({ok:true,json:async()=>url.includes('/oauth/token/')?{open_id:'oauth-stable-test',access_token:'test-only',scope:'user.info.basic,user.info.profile'}:{error:{code:'ok'},data:{user:{open_id:'oauth-stable-test',username:'oauth_test'}}}})});
    const oauth=createIdentityService({enabled:()=>true,verifyLoginAssertion:async input=>{const p=await adapter.finish(input);return {proveedor:'tiktok',namespace:p.clientKey,openId:p.openId,username:p.username,evidence:proof()};}});
    const login=async()=>{const p=adapter.begin();return oauth.authenticate({state:new URL(p.url).searchParams.get('state'),browser:p.browser,code:'test-only'});};
    const before=await User.countDocuments(),first=await login(),second=await login();
    assert.equal(String(first._id),String(second._id));assert.equal(await User.countDocuments(),before+1);
    const user=await User.findById(first._id).select('+password');assert.equal(user.email,undefined);assert.equal(user.password,undefined);assert.equal(user.telefono,undefined);assert.equal(await access(second.token),true);
    const identity=await Identity.findOne({usuarioId:first._id});await oauth.revokeIdentity(identity._id,first._id);assert.equal(await access(second.token),false);await assert.rejects(login(),{status:403});
  });
  await t.test('7.6: desafío acotado, consumo transaccional, replay y asociación vigente',async()=>{
    const {createChallengeService}=require('../src/services/identityChallengeService');
    const login=await service.authenticate(claim()),identity=await Identity.findOne({usuarioId:login._id});
    const input={...source,externalId:randomUUID(),liveId:liveA._id};
    const sender=await service.observePurchaseSender(input,sellerA._id);
    let event;
    const challenges=createChallengeService({enabled:()=>true,verifyEvent:async()=>event});
    const c=await challenges.issue({usuarioId:login._id,identityId:identity._id,senderId:sender._id});
    const model=require('../src/models/desafioIdentidad');assert.equal((await model.findById(c.id).select('+hash')).hash.includes(c.code),false);
    const linking=createIdentityService({enabled:()=>true,verifySenderLink:challenges.verify});
    event={...input,vendedorId:sellerB._id,code:c.code};await assert.rejects(linking.linkSender(sender._id,sellerA._id,{}),{status:403});
    event={...input,vendedorId:sellerA._id,code:c.code};
    await linking.linkSender(sender._id,sellerA._id,{});
    assert.equal(await model.countDocuments({_id:c.id}),0);
    await assert.rejects(linking.linkSender(sender._id,sellerA._id,{}),{status:403});
    assert.deepEqual(await challenges.issue({usuarioId:login._id,identityId:identity._id,senderId:sender._id}),{alreadyLinked:true});
    const other=await service.authenticate(claim());await assert.rejects(challenges.issue({usuarioId:other._id,identityId:identity._id,senderId:sender._id}),{status:403});
  });
  await t.test('7.6: revocar OAuth o vencer desafío impide vincular; no hay verificador por defecto',async()=>{
    const {createChallengeService}=require('../src/services/identityChallengeService');
    const login=await service.authenticate(claim()),identity=await Identity.findOne({usuarioId:login._id});
    const input={...source,externalId:randomUUID(),liveId:liveA._id},sender=await service.observePurchaseSender(input,sellerA._id);
    let event;const challenges=createChallengeService({enabled:()=>true,verifyEvent:async()=>event});
    const issue=()=>challenges.issue({usuarioId:login._id,identityId:identity._id,senderId:sender._id});
    const c=await issue();event={...input,vendedorId:sellerA._id,code:c.code};
    const verified=await challenges.verify({});await service.revokeIdentity(identity._id,login._id);
    const linking=createIdentityService({enabled:()=>true,verifySenderLink:async()=>verified});
    await assert.rejects(linking.linkSender(sender._id,sellerA._id,{}),{status:403});
    assert.equal((await Sender.findById(sender._id)).status,'unlinked');
    await require('../src/models/desafioIdentidad').updateOne({_id:c.id},{$set:{expiresAt:new Date(0)}});
    await assert.rejects(challenges.verify({}),{status:403});
    await assert.rejects(createChallengeService({enabled:()=>true}).verify({code:c.code}),{status:403});
  });

  await t.test('7.7: evento de proveedor mock vincula sujeto exacto; copia desde otro emisor no consume desafío',async()=>{
    const {EventEmitter}=require('node:events');const {normalizeTikTok}=require('../src/live/tiktokProvider');
    const {createLiveChallengeBridge}=require('../src/live/liveChallengeBridge');
    const {createChallengeService}=require('../src/services/identityChallengeService');
    const login=await service.authenticate(claim()),identity=await Identity.findOne({usuarioId:login._id});
    const data={plataforma:'tiktok',namespace:'webcast-user-id',externalId:'7190000000000000013',usernameObserved:'test_buyer',liveId:liveA._id};
    const sender=await service.observePurchaseSender(data,sellerA._id);
    const challenges=createChallengeService({enabled:()=>true}),c=await challenges.issue({usuarioId:login._id,identityId:identity._id,senderId:sender._id});
    const provider=new EventEmitter(),results=[];
    const bridge=createLiveChallengeBridge({provider,vendedorId:sellerA.id,liveId:liveA.id,enabled:()=>true,onResult:r=>results.push(r)});
    const event=(id,context={})=>normalizeTikTok('comment',{common:{msgId:'7190000000000000012'},user:{id,uniqueId:'test_buyer'},content:c.code},{roomId:'7190000000000000011',vendedorId:sellerA.id,liveId:liveA.id,generation:'test',sequence:1,...context});
    provider.emit('event',event('7190000000000000099'));await bridge.drain();assert.equal(results.at(-1).linked,false);
    assert.ok(await require('../src/models/desafioIdentidad').findById(c.id));assert.equal((await Sender.findById(sender._id)).status,'unlinked');
    provider.emit('event',event(data.externalId,{vendedorId:sellerB.id}));await bridge.drain();assert.equal(results.at(-1).linked,false);
    provider.emit('event',event(data.externalId));await bridge.drain();assert.equal(results.at(-1).linked,true);
    assert.equal(String((await Sender.findById(sender._id)).usuarioId),String(login._id));
    provider.emit('event',event(data.externalId));await bridge.drain();assert.equal(results.at(-1).linked,false);
    assert.deepEqual(await challenges.issue({usuarioId:login._id,identityId:identity._id,senderId:sender._id}),{alreadyLinked:true});
    bridge.close();assert.equal(provider.listenerCount('event'),0);
  });
  await t.test('7.7: puente apagado y evento JSON no pueden acreditar observación real',async()=>{
    const {EventEmitter}=require('node:events'),{createLiveChallengeBridge}=require('../src/live/liveChallengeBridge');
    const provider=new EventEmitter();let calls=0;
    const bridge=createLiveChallengeBridge({provider,vendedorId:sellerA.id,liveId:liveA.id,createChallenges:()=>({verify:async()=>{calls++;}})});
    provider.emit('event',Object.freeze({type:'comment',source:'TIKTOK_LIVE',content:'MIO-'+'a'.repeat(32)}));await bridge.drain();assert.equal(calls,0);bridge.close();
    const other=createLiveChallengeBridge({provider,vendedorId:sellerA.id,liveId:liveA.id,enabled:()=>true,createChallenges:()=>({verify:async()=>{calls++;}})});
    provider.emit('event',JSON.parse(JSON.stringify({type:'comment',source:'TIKTOK_LIVE',content:'MIO-'+'a'.repeat(32)})));await other.drain();assert.equal(calls,0);other.close();
  });

  await require('./helpers/multirrol-cases.cjs')(t);

});
