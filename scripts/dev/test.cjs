const fs = require("node:fs"),
  path = require("node:path"),
  net = require("node:net"),
  crypto = require("node:crypto");
const { spawn, execFileSync } = require("node:child_process");
const { root, local, mongoBinary, load, childEnv } = require("./config.cjs");
const report = {
  measuredAt: new Date().toISOString(),
  baseCommit: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, windowsHide: true }).toString().trim(),
  mongo: "REAL_LOCAL_ONLY",
  externalProviders: "SIMULATED",
  groups: [],
};
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
async function free(port) {
  await new Promise((r, j) => {
    const s = net.createServer();
    s.once("error", j);
    s.listen(port, "127.0.0.1", () => s.close(r));
  });
}
async function run(name, args, cwd, env) {
  const child = spawn(process.execPath, args, {
    cwd,
    env,
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  child.stdout.on("data", (b) => (output += b));
  child.stderr.on("data", (b) => (output += b));
  const code = await new Promise((r, j) => {
    child.once("error", j);
    child.once("close", r);
  });
  output = output.replace(/\u001b\[[0-9;]*m/g, "");
  fs.writeFileSync(path.join(local, `${name}.log`), output);
  const metric = (k) =>
    Number(
      [...output.matchAll(new RegExp(`^# ${k} (\\d+)`, "gm"))].at(-1)?.[1] ??
        -1,
    );
  const result = {
    name,
    exitCode: code,
    ...(output.includes("TAP version")
      ? {
          tests: metric("tests"),
          passed: metric("pass"),
          failed: metric("fail"),
          skipped: metric("skipped"),
        }
      : {}),
  };
  if (name === "angular-tests") {
    result.passed = Number(output.match(/Tests\s+(\d+) passed/)?.[1] || 0);
  }
  if (name === "angular-build")
    result.cssBudgetWarnings = (
      output.match(/exceeded maximum budget/g) || []
    ).length;
  report.groups.push(result);
  console.log(JSON.stringify(result));
  if (name === "backend-mongo-transactions") {
    const nested = {
      name: "backend-reservations-nested",
      tests: Number(output.match(/ℹ tests (\d+)/)?.[1] || 0),
      passed: Number(output.match(/ℹ pass (\d+)/)?.[1] || 0),
      failed: Number(output.match(/ℹ fail (\d+)/)?.[1] || 0),
      skipped: Number(output.match(/ℹ skipped (\d+)/)?.[1] || 0),
    };
    if (!nested.tests || nested.failed || nested.skipped)
      throw new Error("No se pudo acreditar el runner transaccional interno");
    report.groups.push(nested);
    console.log(JSON.stringify(nested));
  }
  if (code !== 0 || result.skipped > 0)
    throw new Error(`Falló ${name}; consultar log local`);
  return result;
}
(async () => {
  const config = load(),
    env = childEnv(config);
  env.MIO_INIT_TEST_MONGOD = mongoBinary;
  env.NG_BUILD_MAX_WORKERS = "2";
  delete env.MONGO_URI;
  const back = path.join(root, "backend"),
    front = path.join(root, "frontend");
  const direct = [
    "producto-busqueda.test.js",
    "vitrina-deseos-mongo.test.js",
    "comercio-mongo.test.js",
    "vitrina-mongo.test.js",
    "live-reservations-mongo.test.js",
    "live-stabilization-mongo.test.js",
    "cabina-mongo.test.js",
    "deferred-link-mongo.test.js",
    "carrito-mongo.test.js",
    "inventario-mongo.test.js",
    "reservas-mongo.test.js",
    "expiracion-reservas-mongo.test.js",
    "comprobantes-mongo.test.js",
    "consistencia-mongo.test.js",
  ];
  const standalone = [
    "credenciales-mongo.test.js",
    "recuperacion-mongo.test.js",
    "verificacion-mongo.test.js",
  ];
  const wrappers = [
    "tk01-mongo.test.js",
    "mongo-init.test.js",
    "admin-account.test.js",
    "identidad-global-mongo.test.js",
    "reservas-aisladas.test.js",
    "concurrencia-relaciones-mongo.test.js",
    "entregas-mongo.test.js",
  ];
  const unit = fs
    .readdirSync(path.join(back, "test"))
    .filter(
      (f) =>
        f.endsWith(".test.js") &&
        ![...direct, ...standalone, ...wrappers].includes(f),
    );
  await run(
    "backend-unit",
    [
      "--test",
      "--test-concurrency=1",
      "--test-reporter=tap",
      ...unit.map((f) => `test/${f}`),
    ],
    back,
    env,
  );
  for (const port of [27182, 27184, 27197, 27196, 27191, 27195, 27198, 27199]) await free(port);
  // Wrappers originales: verifican sus dbpaths, levantan instancias propias y
  // ejecutan los cuatro archivos transaccionales con skipped 0.
  await run(
    "backend-mongo-transactions",
    [
      "--test",
      "--test-concurrency=1",
      "--test-timeout=120000",
      "--test-reporter=tap",
      ...wrappers.map((f) => `test/${f}`),
    ],
    back,
    {
      ...env,
      MIO_IDENTITY_MONGOD: mongoBinary,
      MIO_ADM_MONGOD: mongoBinary,
      MIO_TK01_MONGOD: mongoBinary,
      MIO_INIT_TEST_MONGOD: mongoBinary,
      MIO_RESERVAS_MONGOD: mongoBinary,
      MIO_CONCURRENCIA_MONGOD: mongoBinary,
      MIO_ENTREGAS_MONGOD: mongoBinary,
    },
  );
  const suffix = crypto.randomBytes(16).toString("hex"),
    dbpath = path.join(local, `standalone-${suffix}`);
  fs.mkdirSync(dbpath, { recursive: true });
  const p = spawn(
    mongoBinary,
    [
      "--dbpath",
      dbpath,
      "--bind_ip",
      "127.0.0.1",
      "--port",
      "27191",
      "--logpath",
      path.join(dbpath, "mongo.log"),
    ],
    { windowsHide: true, stdio: "ignore" },
  );
  let connection;
  const mongoose = require("../../backend/node_modules/mongoose");
  try {
    for (let n = 0; n < 60; n++) {
      try {
        connection = await mongoose
          .createConnection(
            "mongodb://127.0.0.1:27191/admin?directConnection=true",
            { serverSelectionTimeoutMS: 500 },
          )
          .asPromise();
        break;
      } catch {
        await pause(100);
      }
    }
    if (!connection) throw new Error("MongoDB standalone de pruebas no inició");
    const options = await connection.db.command({ getCmdLineOpts: 1 });
    if (
      fs.realpathSync(options.parsed.storage.dbPath) !== fs.realpathSync(dbpath)
    )
      throw new Error("Instancia de pruebas ajena");
    await run(
      "backend-mongo-credentials",
      [
        "--test",
        "--test-concurrency=1",
        "--test-timeout=90000",
        "--test-reporter=tap",
        ...standalone.map((f) => `test/${f}`),
      ],
      back,
      {
        ...env,
        MIO_CREDENCIALES_TEST_URI: `mongodb://127.0.0.1:27191/mio_pruebas_credenciales_${suffix}`,
        MIO_RECUPERACION_TEST_URI: `mongodb://127.0.0.1:27191/mio_pruebas_recuperacion_${suffix}`,
        MIO_VERIFICACION_TEST_URI: `mongodb://127.0.0.1:27191/mio_pruebas_verificacion_${suffix}`,
      },
    );
  } finally {
    if (connection) {
      try {
        await connection.db.command({ shutdown: 1 });
      } catch {}
      await connection.close().catch(() => {});
    }
    if (p.exitCode === null) {
      await Promise.race([new Promise((r) => p.once("exit", r)), pause(5000)]);
      if (p.exitCode === null) p.kill();
    }
  }
  await run(
    "angular-tests",
    [
      path.join(front, "node_modules/@angular/cli/bin/ng.js"),
      "test",
      "--watch=false",
    ],
    front,
    env,
  );
  await run(
    "angular-build",
    [path.join(front, "scripts/build.cjs")],
    front,
    { ...env, CI: 'true' },
  );
  report.result = "PASSED";
})()
  .catch((e) => {
    report.result = "FAILED";
    report.error = e.message;
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => {
    fs.mkdirSync(path.join(root, "docs/integracion"), { recursive: true });
    fs.writeFileSync(
      path.join(root, "docs/integracion/tests-adm-01.json"),
      JSON.stringify(report, null, 2) + "\n",
    );
  });
