const { databaseConnection } = require('./config.cjs');
(async () => {
  const connection = await databaseConnection();
  try {
    const result = await require('../../backend/src/services/identityIndexes').prepareIdentityIndexes(connection.db);
    for (const name of ['identidadExterna', 'emisorExterno', 'titularEmisor', 'auditoriaIdentidad']) {
      const source = require(`../../backend/src/models/${name}`);
      const model = connection.model(source.modelName, source.schema);
      await model.createCollection(); await model.createIndexes();
    }
    console.log(JSON.stringify({ environment: 'MIO-DEV', ...result, identityIndexesPrepared: true }));
  } finally { await connection.close(); }
})().catch(e => { console.error(e.message); process.exitCode = 1; });
