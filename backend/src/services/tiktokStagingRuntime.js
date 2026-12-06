const crypto = require('node:crypto');
const settings = require('../config/tiktokStagingConfig');
async function verifyIndexes(db) {
  // Lectura exclusiva: no migrar documentos ni retirar índices en staging.
  const users = await db.collection('usuarios').indexes();
  const identities = await db.collection('identidades_externas').indexes();
  if (!users.some(i => i.unique && JSON.stringify(i.key) === '{"email":1}' && i.partialFilterExpression?.email?.$type === 'string') ||
      users.some(i => i.unique && JSON.stringify(i.key) === '{"email":1}' && !i.partialFilterExpression) ||
      !identities.some(i => i.unique && JSON.stringify(i.key) === '{"proveedor":1,"namespace":1,"openId":1}') ||
      !identities.some(i => i.unique && JSON.stringify(i.key) === '{"proveedor":1,"unionNamespace":1,"unionId":1}'))
    throw new Error('Índices de identidad no acreditados; revisión explícita requerida');
}
function createRoutes(config, enabled, { trustProxy = 'loopback', serviceName = 'MIO STAGING TK-01 Sandbox', liveProfile = false } = {}) {
  const profile=liveProfile?require('../live/observationIdentity').profileAuthorization(config,enabled):undefined;
  const adapter = new (require('./tiktokLoginAdapter').TikTokLogin)({ ...config, scopes: ['user.info.basic'], profileFields: true });
  const service = require('./externalIdentityService').createIdentityService({ enabled, allowedRoles: ['cliente','vendedor'],
    verifyLoginAssertion: async assertion => {
      const p = await adapter.finish(assertion);
      if (!enabled()) throw new Error('Perfil Sandbox vencido');
      return { proveedor: 'tiktok', namespace: p.clientKey, openId: p.openId,
        ...(p.unionId ? { unionNamespace: p.developer, unionId: p.unionId } : {}), nombre: p.displayName,
        tiktokProfile: { displayName: p.displayName, ...(p.avatarUrl ? { avatarUrl: p.avatarUrl } : {}) },
        evidence: { method: 'provider_verified', reference: crypto.randomUUID(), verifiedAt: new Date() } };
    } });
  const flow = require('./tiktokOAuthFlow').createOAuthFlow({ adapter, enabled, profile,
    authenticate: a => service.prepareLogin(a), completeLogin: (claim, registration) => service.completeLogin(claim, registration),
    prepareLink: a => service.prepareLink(a), linkAccount: (claim, context) => service.linkAccount(claim, context),
    publicOrigin: config.publicOrigin, localOrigin: config.localOrigin });
  const routes = require('../routes/tiktokOAuthRoutes').createOAuthRoutes({ flow, enabled, profileContext:profile?.context,
    publicOrigin: config.publicOrigin, localOrigin: config.localOrigin, allowRevoke: false, requireLegalAcceptance: true, registrationRoles: ['cliente','vendedor'],
    authorizeLink: async user => {
      service.assertAccount(user);
      if (!user.emailVerifiedAt || user.authenticationMode === 'external')
        throw Object.assign(new Error('Cuenta local verificada requerida'), { status: 403 });
    }, trustProxy, serviceName });
  return routes;
}
async function install(app, { root, env, connection }) {
  settings.assertStaging(env, connection);
  const config = settings.read(root);
  if (!settings.current(config)) {
    app.get('/api/auth/tiktok/status', (_, res) => res.set('Cache-Control', 'no-store').json({ enabled: false, linkingEnabled: false }));
    return null;
  }
  await verifyIndexes(connection.db);
  const enabled = () => settings.current(config);
  const routes = createRoutes(config, enabled);
  app.use('/api/auth/tiktok', routes.local);
  const server = require('node:http').createServer(routes.publicApp);
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(3009, '127.0.0.1', resolve); });
  const monitor = setInterval(() => { if (!enabled() && server.listening) server.close(); }, 1000);
  monitor.unref();
  return { close: async () => { clearInterval(monitor); if (server.listening) await new Promise(resolve => server.close(resolve)); } };
}
module.exports = { install, verifyIndexes, createRoutes };
