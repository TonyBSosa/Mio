// Operación explícita sobre una conexión ya validada por el ejecutor DEV.
// No syncIndexes, no dropDatabase, no cambios de documentos históricos.
async function prepareIdentityIndexes(db) {
  const users = db.collection('usuarios');
  const indexes = await users.indexes();
  const old = indexes.find(i => i.name === 'email_1');
  if (old && (old.unique !== true || JSON.stringify(old.key) !== '{"email":1}' || old.sparse || old.partialFilterExpression))
    throw new Error('Indice historico inesperado; requiere revision manual');
  const invalid = await users.countDocuments({ email: { $exists: true }, $expr: { $ne: [{ $type: '$email' }, 'string'] } });
  if (invalid) throw new Error('Emails historicos no textuales; no se modifican automaticamente');
  // Crear antes de retirar la restricción antigua: nunca hay ventana sin unicidad.
  await users.createIndex({ email: 1 }, { unique: true, name: 'email_present_unique',
    partialFilterExpression: { email: { $type: 'string' } } });
  if (old) await users.dropIndex('email_1');
  return { emailIndex: 'email_present_unique', legacyIndexReplaced: Boolean(old), documentsChanged: 0 };
}
module.exports = { prepareIdentityIndexes };
