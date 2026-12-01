const { test } = require("node:test");
const assert = require("node:assert/strict");
const { experimentalFlags } = require("../src/config/experimentalFlags");
const { spawnSync } = require("node:child_process");
const path = require("node:path");
test("DEV: flags apagados por defecto y conector real bloqueado incluso con override", () => {
  const f = experimentalFlags({});
  assert.equal(f.LIVE_CAPTURE_MODE, "off");
  assert.equal(f.BUYER_LINKING_MODE, "off");
  assert.ok(Object.values(f).every((v) => v === false || v === "off"));
  assert.throws(
    () => experimentalFlags({ LIVE_CAPTURE_MODE: "tiktok" }),
    /bloqueado/,
  );
  for (const key of [
    "LIVE_PURCHASE_DETECTION_ENABLED",
    "BUYER_TIKTOK_LOGIN_ENABLED",
    "BUYER_CART_ENABLED",
    "LIVE_CATALOG_POLICY_ENABLED",
  ])
    assert.throws(() => experimentalFlags({ [key]: "TRUE" }), /inválido/);
});
test("DEV: guardas rechazan URI de producción, proveedor real y flags activos", () => {
  const { validate, root } = require("../../scripts/dev/config.cjs");
  const env = {
    MIO_DEV_PROFILE: "MIO-DEV-7.0",
    MIO_DEV_INSTANCE: "fixture",
    NODE_ENV: "test",
    MONGO_URI:
      "mongodb://127.0.0.1:27207/mio_pruebas_integracion7?replicaSet=mioDev7",
    PORT: "3007",
    TRUST_PROXY_HOPS: "0",
    SMTP_MODE: "simulated",
    STORAGE_MODE: "simulated",
    JWT_SECRET: "a".repeat(96),
    CORS_ORIGINS: "http://127.0.0.1:4207,http://localhost:4207",
    APP_URL: "http://127.0.0.1:4207",
  };
  const marker = { root, profile: env.MIO_DEV_PROFILE, instanceId: "fixture" };
  assert.equal(validate(env, marker).LIVE_CAPTURE_MODE, undefined);
  assert.equal(validate(env, marker).flags.LIVE_CAPTURE_MODE, "off");
  for (const changed of [
    { MONGO_URI: "mongodb+srv://forbidden.invalid/production" },
    { MONGO_URI: "mongodb://127.0.0.1:27207/MIO" },
    { STORAGE_MODE: "real" },
    { SMTP_HOST: "forbidden.invalid" },
    { BUYER_CART_ENABLED: "true" },
    { NODE_ENV: "production" },
    { PORT: "3000" },
  ])
    assert.throws(() => validate({ ...env, ...changed }, marker));
});
test("DEV: entrada habitual se detiene antes de dotenv/MongoDB", () => {
  const result = spawnSync(
    process.execPath,
    [path.resolve(__dirname, "../server.js")],
    {
      env: {
        ...process.env,
        MONGO_URI: "mongodb+srv://forbidden.invalid/prod",
      },
      encoding: "utf8",
      windowsHide: true,
    },
  );
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Worktree MIO-DEV/);
  assert.doesNotMatch(result.stderr, /MongoServerSelectionError/);
});
