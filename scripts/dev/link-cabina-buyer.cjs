// Infraestructura privada de prueba: ninguna ruta HTTP importa este script.
const { load, childEnv, databaseConnection } = require('./config.cjs');
const { randomUUID } = require('node:crypto');
(async () => {
  const c = load(), check = await databaseConnection(); await check.close();
  Object.assign(process.env, childEnv(c));
  if (!require('./cabina-demo.cjs').apply(c)) throw new Error('Habilita primero la demostración DEV');
  const mongoose = require('../../backend/node_modules/mongoose'); await mongoose.connect(c.MONGO_URI);
  try {
    const sellerId = '507f1f77bcf86cd799439101', buyerId = '507f1f77bcf86cd799439201';
    const senderModel = require('../../backend/src/models/emisorExterno');
    const factory = require('../../backend/src/services/externalIdentityService').createIdentityService({ enabled: () => true,
      verifySenderLink: async p => p });
    const rows = await senderModel.find({ vendedorId: sellerId, plataforma: 'simulated', namespace: 'mio-dev-cabina', externalId: 'fixture:ana.demo' }).select('+externalId');
    let count = 0;
    for (const s of rows) {
      if (s.status === 'linked' && String(s.usuarioId) === buyerId) continue;
      await factory.linkSender(s.id, sellerId, { senderId: s.id, vendedorId: sellerId, usuarioId: buyerId, plataforma: s.plataforma, namespace: s.namespace,
        externalId: s.externalId, evidence: { method: 'manual_verified', reference: randomUUID(), verifiedAt: new Date() } }); count++;
    }
    console.log(JSON.stringify({ source: 'PRIVATE_SIMULATED_FIXTURES_ONLY', linkedContexts: count, buyer: 'buyerA', publicIdentityEndpoint: false }));
  } finally { await mongoose.disconnect(); }
})().catch(e => { console.error(e.message); process.exitCode = 1; });
