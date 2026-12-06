const { test } = require('node:test');
const assert = require('node:assert/strict');
const policy = require('../src/services/comercioPolicy');
test('habilitación comercial falla cerrada y no reutiliza permisos experimentales ni DEV', async t => {
  const keys = ['NODE_ENV', 'COMMERCE_ENABLED', 'MIO_DEV_PROFILE', 'LIVE_CAPTURE_MODE', 'BUYER_LINKING_MODE',
    'LIVE_PURCHASE_DETECTION_ENABLED', 'BUYER_TIKTOK_LOGIN_ENABLED', 'BUYER_CART_ENABLED', 'LIVE_CATALOG_POLICY_ENABLED'];
  const previous = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  t.after(() => { for (const key of keys) {
    if (previous[key] === undefined) delete process.env[key]; else process.env[key] = previous[key];
  } });
  Object.assign(process.env, { NODE_ENV: 'production', LIVE_CAPTURE_MODE: 'off', BUYER_LINKING_MODE: 'off',
    LIVE_PURCHASE_DETECTION_ENABLED: 'false', BUYER_TIKTOK_LOGIN_ENABLED: 'false',
    BUYER_CART_ENABLED: 'false', LIVE_CATALOG_POLICY_ENABLED: 'false' });
  delete process.env.MIO_DEV_PROFILE;
  for (const value of [undefined, '', 'false', 'TRUE', '1']) {
    if (value === undefined) delete process.env.COMMERCE_ENABLED; else process.env.COMMERCE_ENABLED = value;
    assert.equal(policy.enabled(), false);
  }
  process.env.COMMERCE_ENABLED = 'true';
  assert.equal(policy.enabled(), true);
  await assert.rejects(policy.ready(), { status: 503 }); // Sin DB: el flag solo no autoriza escrituras.
  for (const mode of ['test', 'development']) {
    process.env.NODE_ENV = mode; assert.equal(policy.enabled(), false);
  }
  process.env.NODE_ENV = 'production'; process.env.MIO_DEV_PROFILE = 'MIO-DEV-7.0';
  assert.equal(policy.enabled(), false);
  delete process.env.MIO_DEV_PROFILE;
  for (const key of ['LIVE_PURCHASE_DETECTION_ENABLED', 'BUYER_TIKTOK_LOGIN_ENABLED', 'BUYER_CART_ENABLED', 'LIVE_CATALOG_POLICY_ENABLED']) {
    process.env[key] = 'true'; assert.equal(policy.enabled(), false); process.env[key] = 'false';
  }
});
