// Herramienta manual de publicación. Sin dotenv, arranque de servidor ni rutas comerciales.
const mongoose = require('mongoose');
const { models, verifyIndexes, configuration } = require('./inicializarMongo');
const { verifyDatabase } = require('../config/renderBetaConfig');
const allowed = new Set([
  'infra_economic_configs', 'infra_economic_ledger', 'infra_economic_scenarios',
  'infra_incidents', 'infra_live_summaries', 'infra_profitability_scenarios',
  'infra_provider_configs', 'infra_provider_history', 'infra_retention_configs',
  'infra_telemetry_buckets',
]);
const database = 'mio_staging';
function check(ok) {
  if (!ok) throw new Error('Precondición de publicación incumplida');
}

async function prepare(connection, apply = false) {
  check(connection.name === database && typeof apply === 'boolean');
  const hello = await connection.db.admin().command({ hello: 1 });
  check(hello.setName || hello.msg === 'isdbgrid');
  const all = models(connection);
  const infra = all.filter(m => allowed.has(m.collection.name));
  check(infra.length === 10 && all.length === 32);
  const inventory = await connection.db.listCollections({}, { nameOnly: true }).toArray();
  const pending = [];
  for (const model of all) {
    const name = model.collection.name;
    const existing = inventory.find(c => c.name === name);
    if (existing) check(existing.type === 'collection');
    if (!allowed.has(name)) {
      check(existing);
      await verifyIndexes(model);
      continue;
    }
    if (existing) {
      try { await verifyIndexes(model); continue; }
      catch (error) {
        if (error.code !== 'INDEX_VERIFICATION_FAILED') throw error;
        // No aplicar TTL ni índices únicos retrospectivamente sobre datos no verificados.
        check(!(await model.collection.findOne({}, { projection: { _id: 1 } })));
      }
    }
    pending.push({ model, missing: !existing });
  }
  const legacy = (await connection.db.collection('usuarios').indexes()).some(i =>
    i.unique && JSON.stringify(i.key) === '{"email":1}' && !i.partialFilterExpression);
  check(!legacy);
  const names = pending.map(p => p.model.collection.name);
  if (pending.length && !apply) return { status: 'PENDING', pending: names };
  for (const {model, missing} of pending) {
    if (missing) await connection.db.createCollection(model.collection.name);
    check(!(await model.collection.findOne({}, { projection: { _id: 1 } })));
    await model.createIndexes();
  }
  await verifyDatabase(connection, { database });
  return { status: 'READY', prepared: names, verifiedModels: all.length };
}

async function main(args) {
  check(args.length === 1 && ['--check','--apply-infra'].includes(args[0]));
  // Reutiliza únicamente la validación de URI, host y entorno del inicializador.
  const config = configuration(process.env, ['--initialize', database]);
  const uri = new URL(config.uri);
  check(uri.searchParams.get('retryWrites') === 'true' && uri.searchParams.get('w') === 'majority');
  const c = mongoose.createConnection(config.uri, {
    autoIndex: false, autoCreate: false, maxPoolSize: 2, serverSelectionTimeoutMS: 10000,
  });
  try {
    await c.asPromise();
    const result = await prepare(c, args[0] === '--apply-infra');
    console.log(JSON.stringify(result));
    if (result.status !== 'READY') process.exitCode = 2;
  } finally { await c.close(); }
}

if (require.main === module) main(process.argv.slice(2)).catch(() => {
  console.error('BLOCKED: verificar entorno aislado, destino, permisos e índices. No desplegar.');
  process.exitCode = 1;
});
module.exports = { prepare };
