const { test } = require('node:test'), assert = require('node:assert/strict');
const log = require('../src/services/operationalLog');
const beta = require('../src/config/renderBetaConfig');
test('arranque integrado: conserva diagnóstico beta en un único registro estructurado sin secretos', () => {
  const error = Object.assign(new Error('SECRET_URI'), { code:'INDEX_VERIFICATION_FAILED',
    collection:'notificaciones_reserva',index:'reservaId_1',cause:'SECRET_PASSWORD' });
  const entry = log.record('error','process','startup_failed', {category:'database',
    ...beta.startupDiagnostic(error,'beta_database_verification'),message:error.message,stack:error.stack});
  assert.equal(entry.phase,'beta_database_verification');assert.equal(entry.code,'INDEX_VERIFICATION_FAILED');
  assert.equal(entry.collection,'notificaciones_reserva');assert.equal(entry.index,'reservaId_1');
  assert.doesNotMatch(JSON.stringify(entry),/SECRET|cause|stack/);
  const unknown=log.record('error','process','startup_failed', {...beta.startupDiagnostic({code:'SECRET_TOKEN',collection:'private'},'database_connection')});
  assert.equal(unknown.code,'STARTUP_OPERATION_FAILED');assert.equal(unknown.collection,undefined);
  const rejected=log.record('error','process','startup_failed',{phase:'SECRET',code:'SECRET',collection:'private',index:'private'});
  assert.equal(rejected.phase,undefined);assert.equal(rejected.code,undefined);assert.equal(rejected.collection,undefined);
});
