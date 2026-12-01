const { databaseConnection } = require('./config.cjs');
(async () => {
  const c = await databaseConnection();
  try {
    const report = await require('../../backend/src/services/reservationIndexes').prepareReservationIndexes(c.db);
    for (const name of ['confirmacionCompra', 'auditoriaComercial']) {
      const source = require(`../../backend/src/models/${name}`);
      const model = c.model(source.modelName, source.schema);
      await model.createCollection(); await model.createIndexes();
    }
    console.log(JSON.stringify({ environment: 'MIO-DEV', ...report }));
  } finally { await c.close(); }
})().catch(e => { console.error(e.message); process.exitCode = 1; });
