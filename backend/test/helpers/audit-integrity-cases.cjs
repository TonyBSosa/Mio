const assert = require('node:assert/strict');
const mongoose = require('mongoose');

module.exports = async parent => parent.test('M10-C5: bitácora append-only y cierre administrativo limitado', async t => {
  const Commercial = require('../../src/models/auditoriaComercial');
  const Identity = require('../../src/models/auditoriaIdentidad');
  const Admin = require('../../src/models/auditoriaAdministrativa');
  await Promise.all([Commercial, Identity].map(model => model.createCollection()));
  const id = () => new mongoose.Types.ObjectId();
  const commercial = () => Commercial.create({ tipo: 'solicitud_origen', actorId: id(), vendedorId: id(),
    entidadId: id(), fecha: new Date() });
  const identity = () => Identity.create({ action: 'identity_linked', targetId: id(), actorId: id(),
    method: 'm10_synthetic', at: new Date() });
  const admin = resultado => Admin.create({ usuarioId: id(), actorId: id(), actorTipo: 'admin',
    accion: 'recuperar-password', motivo: 'Verificación M10 ficticia', fecha: new Date(),
    anterior: { estado: 'activo' }, posterior: { estado: 'activo' }, resultado });
  const denied = e => e.code === 'AUDIT_APPEND_ONLY';

  await t.test('registro comercial no admite update, reemplazo, bulkWrite, save o borrado', async () => {
    const a = await commercial();
    const attempts = [
      () => Commercial.updateOne({ _id: a._id }, { $set: { tipo: 'cancelacion_vendedor' } }),
      () => Commercial.findOneAndUpdate({ _id: a._id }, { $set: { fecha: new Date(0) } }),
      () => Commercial.updateMany({}, { $set: { actorId: id() } }),
      () => Commercial.replaceOne({ _id: a._id }, a.toObject()),
      () => Commercial.bulkWrite([{ deleteOne: { filter: { _id: a._id } } }]),
      () => Commercial.deleteOne({ _id: a._id }),
      () => Commercial.deleteMany({ _id: a._id }),
      () => a.deleteOne(),
      () => { a.tipo = 'cancelacion_vendedor'; return a.save(); },
    ];
    for (const attempt of attempts) await assert.rejects(attempt, denied);
    const preserved = await Commercial.findById(a._id).lean();
    assert.equal(preserved.tipo, 'solicitud_origen');
  });

  await t.test('evidencia de identidad no admite modificación o eliminación', async () => {
    const a = await identity();
    await assert.rejects(Identity.updateOne({ _id: a._id }, { $set: { action: 'identity_revoked' } }), denied);
    await assert.rejects(Identity.findOneAndDelete({ _id: a._id }), denied);
    assert.equal((await Identity.findById(a._id)).action, 'identity_linked');
  });

  await t.test('administración protege fotografías, actor y hechos originales', async () => {
    const a = await admin('aplicado');
    await assert.rejects(Admin.updateOne({ _id: a._id }, { $set: { 'anterior.estado': 'baneado' } }), denied);
    await assert.rejects(Admin.updateOne({ _id: a._id }, { $set: { actorId: id() } }, { overwriteImmutable: true }), denied);
    await assert.rejects(Admin.deleteOne({ _id: a._id }), denied);
    assert.equal((await Admin.findById(a._id)).anterior.estado, 'activo');
  });

  await t.test('solo permite completar una intención pendiente, conservando su hecho y sin reescribir resultado final', async () => {
    const a = await admin('pendiente');
    const before = a.toObject();
    const set = { resultado: 'simulado', detalle: 'm10_synthetic', finalizadoEn: new Date() };
    assert.equal((await Admin.updateOne({ _id: a._id, resultado: 'pendiente' }, { $set: set })).matchedCount, 1);
    assert.equal((await Admin.updateOne({ _id: a._id, resultado: 'pendiente' },
      { $set: { ...set, resultado: 'fallido' } })).matchedCount, 0);
    const after = (await Admin.findById(a._id)).toObject();
    for (const key of ['usuarioId','actorId','actorTipo','accion','motivo','fecha','anterior','posterior']) {
      assert.deepEqual(after[key], before[key]);
    }
    assert.equal(after.resultado, 'simulado');
    await assert.rejects(Admin.updateOne({ _id: a._id }, { $set: set }), denied);
    await assert.rejects(Admin.updateOne({ _id: a._id, resultado: 'pendiente' },
      { $set: { ...set, motivo: 'changed' } }), denied);
    await assert.rejects(Admin.updateOne({ _id: a._id, resultado: 'pendiente' },
      [{ $set: { resultado: 'fallido' } }], { updatePipeline: true }), denied);
  });
});
