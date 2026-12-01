const Solicitud = require('../models/solicitudApartado');
async function prepareReservationIndexes(db) {
  const collection = db.collection('solicitudes_apartado');
  const names = ['solicitud_pendiente_unica', 'solicitud_activa_unica', 'solicitud_ciclo_activo_unica', 'solicitud_financiera_unica'];
  const old = (await collection.indexes()).filter(i => names.includes(i.name));
  for (const index of old) {
    const expected = Solicitud.schema.indexes().find(([, o]) => o.name === index.name + '_v73')[1].partialFilterExpression.estado;
    if (!index.unique || JSON.stringify(index.key) !== '{"compradorId":1,"productoId":1}' ||
        JSON.stringify(index.partialFilterExpression) !== JSON.stringify({ estado: expected }))
      throw new Error('Indice historico de solicitudes inesperado; requiere revision');
  }
  // Primero construir restricciones para compradores y emisores; después sustituir
  // los índices antiguos que trataban a todos los emisores sin cuenta como null.
  for (const [key, options] of Solicitud.schema.indexes()) await collection.createIndex(key, options);
  for (const index of old) await collection.dropIndex(index.name);
  return { legacyIndexesReplaced: old.length, documentsChanged: 0 };
}
module.exports = { prepareReservationIndexes };
