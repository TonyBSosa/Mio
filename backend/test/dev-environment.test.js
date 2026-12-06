const { test } = require("node:test");
const assert = require("node:assert/strict");
const { experimentalFlags } = require("../src/config/experimentalFlags");
const { spawnSync } = require("node:child_process");
const path = require("node:path");
const fs = require("node:fs");
const os = require("node:os");

// Exercise checkout shapes explicitly instead of borrowing the host's Git layout,
// .env files, credentials or working directory. Dependencies are tripwires: a
// guard must fail before dotenv/application/DB code can run.
function checkout(t, gitKind = "file", blockDotenv = false) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "mio-dev-guards-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const file of [
    "backend/server.js",
    "backend/src/config/experimentalFlags.js",
    "scripts/dev/config.cjs",
  ]) {
    const dest = path.join(root, file);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(path.resolve(__dirname, "../..", file), dest);
  }
  if (gitKind === "file")
    fs.writeFileSync(path.join(root, ".git"), "gitdir: fixture-only\n");
  else if (gitKind === "directory") fs.mkdirSync(path.join(root, ".git"));
  const tripwires = {
    "backend/node_modules/dotenv/index.js": blockDotenv
      ? "throw new Error('DOTENV_LOADED');"
      : "exports.config = () => ({});",
    "backend/src/expressApp.js": "throw new Error('APPLICATION_LOADED');",
    "backend/src/config/db.js": "throw new Error('DATABASE_LOADED');",
  };
  for (const [file, code] of Object.entries(tripwires)) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), code);
  }
  return root;
}

function start(root, overrides = {}) {
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([key]) =>
      /^(SystemRoot|WINDIR|PATH|TEMP|TMP|COMSPEC|PATHEXT)$/i.test(key),
    ),
  );
  const result = spawnSync(process.execPath, [path.join(root, "backend/server.js")], {
    cwd: os.tmpdir(),
    env: { ...env, ...overrides },
    encoding: "utf8",
    windowsHide: true,
    timeout: 10000,
  });
  assert.ifError(result.error);
  assert.notEqual(result.status, 0);
  assert.doesNotMatch(result.stderr, /DOTENV_LOADED|APPLICATION_LOADED|DATABASE_LOADED|MongoServerSelectionError/);
  return result;
}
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
test("DEV: guardas rechazan URI de producción, proveedor real y flags activos", (t) => {
  const fixtureRoot = checkout(t);
  const { validate, root } = require(path.join(fixtureRoot, "scripts/dev/config.cjs"));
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
test("DEV: entrada habitual se detiene antes de dotenv/MongoDB", (t) => {
  const root = checkout(t, "file", true);
  for (const env of [
    {},
    { MONGO_URI: "mongodb+srv://forbidden.invalid/prod" },
    { MONGO_URI: "mongodb+srv://forbidden.invalid/prod", JWT_SECRET: "fixture-only" },
  ]) assert.match(start(root, env).stderr, /Worktree MIO-DEV/);
});

test("DEV: configuración rechaza checkout normal y carpeta sin Git", (t) => {
  for (const kind of ["directory", "absent"]) {
    const root = checkout(t, kind);
    const config = require(path.join(root, "scripts/dev/config.cjs"));
    assert.throws(() => config.setup(), /MIO-DEV requiere un worktree independiente/);
    assert.equal(fs.existsSync(path.join(root, ".env.dev")), false);
    assert.equal(fs.existsSync(path.join(root, ".local")), false);
  }
});

test("Checkout normal: credenciales faltantes fallan antes de cargar aplicación/DB", (t) => {
  for (const kind of ["directory", "absent"]) {
    const root = checkout(t, kind);
    for (const env of [
      {},
      { MONGO_URI: "mongodb+srv://forbidden.invalid/prod" },
      { JWT_SECRET: "fixture-only" },
    ]) {
      const result = start(root, env);
      assert.match(result.stderr, /Configura MONGO_URI y JWT_SECRET/);
      assert.doesNotMatch(result.stderr, /Worktree MIO-DEV/);
    }
  }
});
