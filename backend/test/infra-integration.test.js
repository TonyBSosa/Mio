const test = require('node:test');
const assert = require('node:assert/strict');
const config = require('../src/infra/config');
const { createAlertEngine } = require('../src/infra/alertEngine');
const { LiveCollector } = require('../src/infra/liveCollector');

test('INFRA: cualquier apagado explícito prevalece sobre el otro flag', () => {
  assert.equal(config.isEnabled({}), true);
  assert.equal(config.isEnabled({ INFRA_ENABLED: 'false', INFRA_METRICS_ENABLED: 'true' }), false);
  assert.equal(config.isEnabled({ INFRA_ENABLED: 'true', INFRA_METRICS_ENABLED: 'false' }), false);
});

test('INFRA: el contador de descartes incluye saturación y descarte local, sin duplicados', () => {
  const collector = new LiveCollector();
  const key = { sellerId: 's', liveId: 'l' };
  collector.onConnectRequested(key);
  collector.onConnected(key);
  collector.onEventRejectedByLimit(key);
  for (const terminal of ['duplicated', 'dropped_local']) {
    collector.onEventReceived(key);
    collector.onEventFinished({ ...key, terminal, startedAt: performance.now() });
  }
  assert.equal(collector.discardedTotal, 2);
  collector.reset();
  assert.equal(collector.discardedTotal, 0);
});

test('INFRA: dos arranques no reutilizan la clave persistida del primer incidente', () => {
  const first = () => createAlertEngine().evaluateSample({ 'live.discardedTotal': 10 }).newIncidents[0].id;
  const a = first();
  assert.ok(a.length <= 32);
  assert.notEqual(a, first());
});
