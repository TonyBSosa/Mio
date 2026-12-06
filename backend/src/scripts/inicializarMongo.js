// Operación manual: no carga dotenv, servidor, correo ni servicios comerciales.
const { randomUUID } = require('node:crypto');
const BASES = ['mio_staging', 'mio_prod_v2'];
const TECH = '_mio_initialization_probe';
class InitError extends Error { constructor(code) { super('Inicialización no completada'); this.code = code; } }
function configuration(env = process.env, args = process.argv.slice(2)) {
  let uri;
  try { uri = new URL(env.MIO_DB_INIT_URI); } catch { throw new InitError('CONFIG_INVALID'); }
  const database = env.MIO_DB_INIT_DATABASE;
  const forbidden = Object.entries(env).some(([k, v]) => v &&
    /^(MONGO_URI|JWT_SECRET|MIO_DEV_PROFILE|BREVO_API_KEY|SUPABASE_.*|SMTP_HOST|SMTP_USER|SMTP_PASSWORD|TIKTOK_.*)$/.test(k));
  const allowedOptions = ['retryWrites', 'w', 'appName', 'authSource'];
  if (args.length !== 2 || args[0] !== '--initialize' || args[1] !== database ||
      !BASES.includes(database) || env.NODE_ENV !== 'test' || env.COMMERCE_ENABLED !== 'false' || forbidden ||
      uri.protocol !== 'mongodb+srv:' || uri.port || uri.hash || !uri.username || !uri.password ||
      !/^[a-z0-9.-]+\.mongodb\.net$/.test(uri.hostname) || uri.hostname !== env.MIO_DB_INIT_HOST ||
      uri.pathname !== '/' + database || [...uri.searchParams.keys()].some(k => !allowedOptions.includes(k)) ||
      (uri.searchParams.has('w') && uri.searchParams.get('w') !== 'majority') ||
      (uri.searchParams.has('retryWrites') && uri.searchParams.get('retryWrites') !== 'true'))
    throw new InitError('CONFIG_INVALID');
  return { uri: env.MIO_DB_INIT_URI, database };
}
async function connect(config) {
  const mongoose = require('mongoose');
  return mongoose.createConnection(config.uri, { autoIndex: false, autoCreate: false,
    serverSelectionTimeoutMS: 10000, socketTimeoutMS: 15000, waitQueueTimeoutMS: 10000,
    maxPoolSize: 3 }).asPromise();
}
function models(connection) {
  const fs = require('node:fs'), path = require('node:path');
  const directory = path.join(__dirname, '../models');
  return fs.readdirSync(directory).filter(f => f.endsWith('.js')).sort().map(file => {
    const source = require(path.join(directory, file));
    return connection.model(source.modelName, source.schema.clone());
  });
}
const canonical = value => JSON.stringify(value, (_, v) => v && typeof v === 'object' && !Array.isArray(v)
  ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b))) : v);
async function verifyIndexes(model) {
  const actual = await model.collection.indexes();
  for (const [key, options] of model.schema.indexes()) {
    const match = actual.find(index => JSON.stringify(index.key) === JSON.stringify(key) &&
      (!options.name || index.name === options.name) && Boolean(index.unique) === Boolean(options.unique) &&
      Boolean(index.sparse) === Boolean(options.sparse) && !index.hidden &&
      canonical(index.partialFilterExpression) === canonical(options.partialFilterExpression) &&
      index.expireAfterSeconds === options.expireAfterSeconds &&
      (!index.collation || canonical(index.collation) === canonical(options.collation)));
    if (!match) throw Object.assign(new InitError('INDEX_VERIFICATION_FAILED'), {
      index: options.name || Object.entries(key).map(([field, direction]) => field + '_' + direction).join('_'),
    });
  }
}
async function run({ args, open = connect, loadModels = models } = {}) {
  const result = { status: 'FAILED', checks: [], cleanup: 'NOT_REQUIRED' };
  let connection, collection, attempted = false, phase = 'configuracion';
  const runId = randomUUID();
  const ids = [0, 1, 2, 3].map(n => runId + ':' + n);
  const own = { runId, _id: { $in: ids } };
  try {
    const config = configuration(process.env, args);
    phase = 'conexion'; connection = await open(config);
    if (connection.name !== config.database) throw new InitError('DATABASE_MISMATCH');
    const hello = await connection.db.admin().command({ hello: 1 });
    if (!hello.setName && hello.msg !== 'isdbgrid') throw new InitError('TRANSACTIONS_UNAVAILABLE');
    phase = 'base_vacia';
    // Revisar TODAS las colecciones, no solo las conocidas por Mongoose.
    const collections = await connection.db.listCollections({}, { nameOnly: false }).toArray();
    for (const item of collections) {
      if (item.type !== 'collection') throw new InitError('UNEXPECTED_NAMESPACE');
      if (await connection.db.collection(item.name).findOne({}, { projection: { _id: 1 }, maxTimeMS: 10000 }))
        throw new InitError('DATABASE_NOT_EMPTY');
    }
    result.checks.push('base_sin_datos');
    phase = 'indices';
    const allModels = loadModels(connection);
    if (!allModels.length || allModels.some(m => m.collection.name === TECH)) throw new InitError('MODELS_INVALID');
    for (const model of allModels) {
      await model.createCollection(); await model.createIndexes(); await verifyIndexes(model);
    }
    result.collections = allModels.length; result.checks.push('colecciones_e_indices');
    // Colección técnica vacía conservada: nunca se elimina una colección ni una base.
    await connection.db.createCollection(TECH);
    collection = connection.db.collection(TECH);
    const txOptions = { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority', wtimeoutMS: 10000 },
      maxCommitTimeMS: 10000 };
    const transaction = async operation => {
      const session = await connection.startSession();
      try { return await session.withTransaction(() => operation(session), txOptions); }
      finally { await session.endSession(); }
    };
    phase = 'transaccion_confirmada'; attempted = true;
    await transaction(session => collection.insertMany(ids.slice(0, 2).map(_id => ({ _id, runId })), { session }));
    if (await collection.countDocuments({ runId, _id: { $in: ids.slice(0, 2) } }) !== 2)
      throw new InitError('COMMIT_NOT_CONFIRMED');
    result.checks.push('transaccion_confirmada');
    phase = 'transaccion_abortada';
    const abort = new InitError('EXPECTED_ABORT');
    try {
      await transaction(async session => {
        await collection.insertMany(ids.slice(2).map(_id => ({ _id, runId })), { session });
        throw abort;
      });
      throw new InitError('ABORT_NOT_CONFIRMED');
    } catch (error) { if (error !== abort) throw error; }
    if (await collection.countDocuments({ runId, _id: { $in: ids.slice(2) } }) !== 0)
      throw new InitError('ABORT_NOT_CONFIRMED');
    result.checks.push('transaccion_abortada'); result.status = 'PASSED';
  } catch (error) {
    result.error = { etapa: phase, codigo: error instanceof InitError ? error.code : 'OPERATION_FAILED' };
  } finally {
    if (attempted) {
      try {
        await collection.deleteMany(own, { writeConcern: { w: 'majority', wtimeoutMS: 10000 } });
        if (await collection.countDocuments(own) !== 0) throw new InitError('CLEANUP_FAILED');
        result.cleanup = 'DELETED'; result.checks.push('limpieza_tecnica');
      } catch {
        result.status = 'FAILED'; result.cleanup = 'PENDING'; result.technicalRunId = runId;
        result.error ||= { etapa: 'limpieza', codigo: 'CLEANUP_FAILED' };
      }
    }
    if (connection) {
      try { await connection.close(); }
      catch { result.status = 'FAILED'; result.error ||= { etapa: 'cierre', codigo: 'CLOSE_FAILED' }; }
    }
  }
  return result; // No emitir URI, credenciales, documentos ni errores originales.
}
if (require.main === module) run().then(result => {
  console.log(JSON.stringify(result)); if (result.status !== 'PASSED') process.exitCode = 1;
}).catch(() => { console.error('mongo_init: ERROR_INTERNO'); process.exitCode = 1; });
module.exports = { configuration, run, models, verifyIndexes };
