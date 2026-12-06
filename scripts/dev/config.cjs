const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { parseEnv } = require("node:util");
const root = fs.realpathSync(path.resolve(__dirname, "../.."));
const local = path.join(root, ".local");
const ports = Object.freeze({
  web: 4207,
  api: 3007,
  control: 3008,
  mongo: 27207,
});
const database = "mio_pruebas_integracion7",
  replica = "mioDev7";
const mongoBinary = "C:\\Program Files\\MongoDB\\Server\\8.2\\bin\\mongod.exe";
function worktree() {
  const gitLocation = path.join(root, ".git");
  const primaryCheckout = "D:/VANGUARDIA/MIO";
  if (
    !fs.existsSync(gitLocation) ||
    !fs.statSync(gitLocation).isFile() ||
    (fs.existsSync(primaryCheckout) && root === fs.realpathSync(primaryCheckout))
  )
    throw new Error("MIO-DEV requiere un worktree independiente");
}
function setup() {
  worktree();
  fs.mkdirSync(local, { recursive: true });
  const marker = path.join(local, "installation.json"),
    envFile = path.join(root, ".env.dev");
  if (fs.existsSync(marker) !== fs.existsSync(envFile))
    throw new Error("Configuración incompleta; no se sobrescribe");
  if (fs.existsSync(marker)) return load();
  const instanceId = crypto.randomUUID();
  const values = {
    MIO_DEV_PROFILE: "MIO-DEV-7.0",
    MIO_DEV_INSTANCE: instanceId,
    NODE_ENV: "test",
    MONGO_URI: `mongodb://127.0.0.1:${ports.mongo}/${database}?replicaSet=${replica}`,
    JWT_SECRET: crypto.randomBytes(48).toString("hex"),
    PORT: String(ports.api),
    CORS_ORIGINS: `http://127.0.0.1:${ports.web},http://localhost:${ports.web}`,
    TRUST_PROXY_HOPS: "0",
    APP_URL: `http://127.0.0.1:${ports.web}`,
    SMTP_MODE: "simulated",
    STORAGE_MODE: "simulated",
    RESERVAS_PRUEBA_HABILITADAS: "true",
    RESERVAS_PRUEBA_VENDEDORES:
      "507f1f77bcf86cd799439101,507f1f77bcf86cd799439102",
    EMAIL_VERIFICATION_LEGACY_MODE: "off",
    LIVE_CAPTURE_MODE: "off",
    LIVE_PURCHASE_DETECTION_ENABLED: "false",
    BUYER_TIKTOK_LOGIN_ENABLED: "false",
    BUYER_LINKING_MODE: "off",
    BUYER_CART_ENABLED: "false",
    LIVE_CATALOG_POLICY_ENABLED: "false",
  };
  fs.writeFileSync(
    envFile,
    Object.entries(values)
      .map(([k, v]) => `${k}=${v}`)
      .join("\n") + "\n",
    { flag: "wx", mode: 0o600 },
  );
  fs.writeFileSync(
    marker,
    JSON.stringify({ instanceId, root, profile: "MIO-DEV-7.0" }, null, 2),
    { flag: "wx" },
  );
  return load();
}
function validate(env, marker) {
  worktree();
  if (
    Object.keys(env).some((k) =>
      /^(SUPABASE_|TIKTOK_|SMTP_(HOST|USER|PASSWORD))/.test(k),
    )
  )
    throw new Error(
      "Credenciales de proveedores externos prohibidas en MIO-DEV",
    );
  if (
    marker.root !== root ||
    marker.profile !== "MIO-DEV-7.0" ||
    env.MIO_DEV_PROFILE !== marker.profile ||
    env.MIO_DEV_INSTANCE !== marker.instanceId
  )
    throw new Error("Perfil MIO-DEV ajeno o alterado");
  if (
    env.MONGO_URI !==
      `mongodb://127.0.0.1:${ports.mongo}/${database}?replicaSet=${replica}` ||
    env.NODE_ENV !== "test" ||
    env.PORT !== String(ports.api) ||
    env.TRUST_PROXY_HOPS !== "0" ||
    env.SMTP_MODE !== "simulated" ||
    env.STORAGE_MODE !== "simulated" ||
    !/^[a-f0-9]{96}$/.test(env.JWT_SECRET || "")
  )
    throw new Error(
      "Solo se admite MongoDB local exclusivo y proveedores simulados",
    );
  if (
    env.CORS_ORIGINS !==
      `http://127.0.0.1:${ports.web},http://localhost:${ports.web}` ||
    env.APP_URL !== `http://127.0.0.1:${ports.web}`
  )
    throw new Error("Origen DEV inválido");
  const flags =
    require("../../backend/src/config/experimentalFlags").experimentalFlags(
      env,
    );
  if (Object.values(flags).some((v) => v !== false && v !== "off"))
    throw new Error("Incremento 7.0 requiere todos los flags apagados");
  return { ...env, flags, instanceId: marker.instanceId };
}
function load() {
  return validate(
    parseEnv(fs.readFileSync(path.join(root, ".env.dev"), "utf8")),
    JSON.parse(fs.readFileSync(path.join(local, "installation.json"), "utf8")),
  );
}
function childEnv(config = load()) {
  const env = {};
  for (const k of [
    "SystemRoot",
    "WINDIR",
    "PATH",
    "Path",
    "TEMP",
    "TMP",
    "USERPROFILE",
    "LOCALAPPDATA",
    "APPDATA",
    "COMSPEC",
    "PATHEXT",
  ])
    if (process.env[k]) env[k] = process.env[k];
  for (const [k, v] of Object.entries(config))
    if (typeof v === "string") env[k] = v;
  return env;
}
async function databaseConnection({ allowEmpty = false } = {}) {
  const config = load(),
    mongoose = require("../../backend/node_modules/mongoose");
  const c = await mongoose
    .createConnection(config.MONGO_URI, {
      serverSelectionTimeoutMS: 3000,
      autoIndex: false,
    })
    .asPromise();
  try {
    const hello = await c.db.admin().command({ hello: 1 }),
      opts = await c.db.admin().command({ getCmdLineOpts: 1 });
    if (
      hello.setName !== replica ||
      !hello.isWritablePrimary ||
      fs.realpathSync(opts.parsed.storage.dbPath) !==
        fs.realpathSync(path.join(local, "mongo"))
    )
      throw new Error("Instancia MongoDB ajena");
    const metadata = await c.db
      .collection("_dev_metadata")
      .findOne({ _id: "installation" });
    if (!metadata) {
      if (!allowEmpty || (await c.db.listCollections().toArray()).length)
        throw new Error("Base sin marca de propiedad DEV");
    } else if (metadata.instanceId !== config.instanceId)
      throw new Error("Base de otra instalación");
    return c;
  } catch (e) {
    await c.close();
    throw e;
  }
}
module.exports = {
  root,
  local,
  ports,
  database,
  replica,
  mongoBinary,
  setup,
  load,
  validate,
  childEnv,
  databaseConnection,
};
