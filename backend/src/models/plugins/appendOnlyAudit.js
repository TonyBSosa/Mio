const mongoose = require('mongoose');

// Protección de la vía ODM de la aplicación. No sustituye permisos del operador Mongo.
module.exports = function appendOnlyAudit(schema, { finishPending = false } = {}) {
  const reject = () => {
    throw Object.assign(new Error('La bitácora no admite modificar o eliminar hechos registrados'),
      { code: 'AUDIT_APPEND_ONLY', status: 409 });
  };
  schema.pre('save', function () { if (!this.isNew) reject(); });
  schema.pre('deleteOne', { document: true, query: false }, reject);
  for (const operation of ['updateMany','findOneAndUpdate','replaceOne','findOneAndReplace',
    'deleteOne','deleteMany','findOneAndDelete','bulkWrite']) schema.pre(operation, reject);

  schema.pre('updateOne', function () {
    if (!finishPending) return reject();
    const filter = this.getFilter(), update = this.getUpdate(), options = this.getOptions();
    const set = update?.$set;
    const fields = set && typeof set === 'object' && !Array.isArray(set) ? Object.keys(set) : [];
    if (Object.keys(filter).sort().join(',') !== '_id,resultado' ||
        !mongoose.isObjectIdOrHexString(filter._id) || filter.resultado !== 'pendiente' ||
        Array.isArray(update) || Object.keys(update || {}).join(',') !== '$set' || options.upsert ||
        !fields.includes('resultado') || !fields.includes('finalizadoEn') ||
        fields.some(key => !['resultado','detalle','finalizadoEn'].includes(key)) ||
        !schema.path('resultado').enumValues.filter(v => v !== 'pendiente').includes(set.resultado) ||
        !(set.finalizadoEn instanceof Date) || !Number.isFinite(+set.finalizadoEn) ||
        (set.detalle !== undefined && (typeof set.detalle !== 'string' || set.detalle.length > 80))) return reject();
    // CAS pendiente -> terminal: no modifica actor, entidad, motivo, fecha o fotografías.
    this.setOptions({ runValidators: true });
  });
};
