const fs = require("node:fs"),
  path = require("node:path"),
  net = require("node:net"),
  http = require("node:http"),
  crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const {
  root,
  local,
  ports,
  replica,
  mongoBinary,
  load,
  childEnv,
} = require("./config.cjs");
let oauthTunnel;
const config = load(),
  children = [],
  token = crypto.randomBytes(32).toString("hex");
const runtime = path.join(local, "runtime.json");
let control,
  closing = false,
  api,
  web,
  mongo,
  ownsRuntime = false,
  monitoring = false,
  resetting = false;
const intentional = new Set();
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
async function free(port) {
  await new Promise((resolve, reject) => {
    const s = net.createServer();
    s.once("error", reject);
    s.listen(port, "127.0.0.1", () => s.close(resolve));
  });
}
function launch(exe, args, name, cwd = root) {
  const fd = fs.openSync(path.join(local, `${name}.log`), "a");
  const p = spawn(exe, args, {
    cwd,
    env: { ...childEnv(config), ...(name === 'web' ? { CI: 'true' } : {}) },
    windowsHide: true,
    stdio: ["ignore", fd, fd],
  });
  fs.closeSync(fd);
  children.push(p);
  p.on("error", () => {
    void stop(1);
  });
  p.once("exit", () => {
    if (!closing && monitoring && !intentional.has(p)) void stop(1);
  });
  return p;
}
async function until(fn, ms = 30000) {
  const end = Date.now() + ms;
  let last;
  while (Date.now() < end) {
    try {
      return await fn();
    } catch (e) {
      last = e;
      await delay(250);
    }
  }
  throw last || new Error("Tiempo agotado");
}
async function stop(code = 0) {
  if (closing) return;
  closing = true;
  if (oauthTunnel && oauthTunnel.exitCode === null) oauthTunnel.kill();
  for (const p of [api, web]) if (p && p.exitCode === null) p.kill();
  await Promise.all(
    [api, web]
      .filter((p) => p && p.exitCode === null)
      .map((p) =>
        Promise.race([new Promise((r) => p.once("exit", r)), delay(5000)]),
      ),
  );
  if (mongo && mongo.exitCode === null) {
    const mongoose = require("../../backend/node_modules/mongoose");
    let c;
    try {
      c = await mongoose
        .createConnection(
          `mongodb://127.0.0.1:${ports.mongo}/admin?directConnection=true`,
          { serverSelectionTimeoutMS: 1000 },
        )
        .asPromise();
      const opts = await c.db.command({ getCmdLineOpts: 1 });
      if (
        fs.realpathSync(opts.parsed.storage.dbPath) !==
        fs.realpathSync(path.join(local, "mongo"))
      )
        throw new Error("Instancia ajena");
      await c.db.command({ shutdown: 1 });
    } catch {
    } finally {
      await c?.close().catch(() => {});
    }
    await Promise.race([
      new Promise((r) =>
        mongo.exitCode !== null ? r() : mongo.once("exit", r),
      ),
      delay(5000),
    ]);
    if (mongo.exitCode === null) mongo.kill();
  }
  if (control) await new Promise((r) => control.close(r));
  // Windows kill does not run the API's signal handlers. Only clean our own marker.
  if (ownsRuntime) require('./mailbox.cjs').removeAccess(local, config.instanceId);
  if (ownsRuntime)
    fs.writeFileSync(
      runtime,
      JSON.stringify({
        instanceId: config.instanceId,
        pid: process.pid,
        status: "stopped",
        stoppedAt: new Date().toISOString(),
      }),
    );
  process.exit(code);
}
(async () => {
  for (const port of Object.values(ports)) await free(port);
  ownsRuntime = true;
  fs.writeFileSync(
    runtime,
    JSON.stringify({
      instanceId: config.instanceId,
      pid: process.pid,
      status: "starting",
    }),
  );
  fs.mkdirSync(path.join(local, "mongo"), { recursive: true });
  mongo = launch(
    mongoBinary,
    [
      "--dbpath",
      path.join(local, "mongo"),
      "--bind_ip",
      "127.0.0.1",
      "--port",
      String(ports.mongo),
      "--replSet",
      replica,
      "--logpath",
      path.join(local, "mongo.log"),
      "--logappend",
    ],
    "mongo-console",
  );
  const mongoose = require("../../backend/node_modules/mongoose");
  const c = await until(() =>
    mongoose
      .createConnection(
        `mongodb://127.0.0.1:${ports.mongo}/admin?directConnection=true`,
        { serverSelectionTimeoutMS: 500 },
      )
      .asPromise(),
  );
  try {
    const opts = await c.db.command({ getCmdLineOpts: 1 });
    if (
      fs.realpathSync(opts.parsed.storage.dbPath) !==
      fs.realpathSync(path.join(local, "mongo"))
    )
      throw new Error("MongoDB ajeno");
    try {
      await c.db.command({ replSetGetStatus: 1 });
    } catch (e) {
      if (e.code !== 94) throw e;
      await c.db.command({
        replSetInitiate: {
          _id: replica,
          members: [{ _id: 0, host: `127.0.0.1:${ports.mongo}` }],
        },
      });
    }
    await until(async () => {
      if (!(await c.db.command({ hello: 1 })).isWritablePrimary)
        throw new Error("Sin primario");
    });
  } finally {
    await c.close();
  }
  await require("./seed.cjs").seed();
  api = launch(
    process.execPath,
    [path.join(root, "scripts/dev/api.cjs")],
    "api",
  );
  await until(async () => {
    const r = await fetch(`http://127.0.0.1:${ports.api}/__dev/health`);
    const h = await r.json();
    if (h.instanceId !== config.instanceId) throw new Error("API ajena");
  });
  const oauthConfig = require('./oauth-runtime.cjs').config();
  if (oauthConfig && oauthConfig.instance === config.instanceId && oauthConfig.until > Date.now()) {
    oauthTunnel = require('./oauth-tunnel.cjs').launch(oauthConfig.publicOrigin);
    await until(async () => {
      if (oauthTunnel.exitCode !== null) throw new Error('ngrok OAuth no inició');
      const h=await fetch(oauthConfig.publicOrigin+'/health',{headers:{'ngrok-skip-browser-warning':'mio-dev'},signal:AbortSignal.timeout(3000)}).then(r=>r.json());
      if(h.service!=='MIO-DEV Login Kit' || !h.ready || h.liveReal!==false) throw new Error('Gateway público no confirmado');
    },15000);
    const end=setTimeout(()=>oauthTunnel?.kill(),Math.max(1,oauthConfig.until-Date.now()));end.unref();
  }
  web = launch(
    process.execPath,
    [
      path.join(root, "frontend/node_modules/@angular/cli/bin/ng.js"),
      "serve",
      "--configuration",
      "integration",
      "--host",
      "127.0.0.1",
      "--port",
      String(ports.web),
    ],
    "web",
    path.join(root, "frontend"),
  );
  await until(async () => {
    const r = await fetch(`http://127.0.0.1:${ports.web}`);
    if (!r.ok) throw new Error("Frontend pendiente");
  }, 60000);
  control = http.createServer(async (req, res) => {
    if (
      req.headers.host !== `127.0.0.1:${ports.control}` ||
      req.headers.origin ||
      req.headers.authorization !== `Bearer ${token}`
    ) {
      res.writeHead(403);
      return res.end();
    }
    if (req.method === "POST" && req.url === "/stop") {
      res.end("OK");
      setImmediate(() => void stop());
      return;
    }
    if (req.method === "POST" && req.url === "/reset") {
      if (resetting || closing) {
        res.writeHead(409);
        return res.end();
      }
      resetting = true;
      try {
        intentional.add(api);
        api.kill();
        await new Promise((r) =>
          api.exitCode !== null ? r() : api.once("exit", r),
        );
        await require("./seed.cjs").seed({ reset: true });
        api = launch(
          process.execPath,
          [path.join(root, "scripts/dev/api.cjs")],
          "api",
        );
        await until(async () => {
          const h = await fetch(
            `http://127.0.0.1:${ports.api}/__dev/health`,
          ).then((r) => r.json());
          if (h.instanceId !== config.instanceId)
            throw new Error("API pendiente");
        });
        res.end("OK");
      } catch {
        res.writeHead(500);
        res.end("Reset rechazado");
      } finally {
        resetting = false;
      }
      return;
    }
    res.writeHead(404);
    res.end();
  });
  await new Promise((r, j) => {
    control.once("error", j);
    control.listen(ports.control, "127.0.0.1", r);
  });
  fs.writeFileSync(
    runtime,
    JSON.stringify(
      {
        instanceId: config.instanceId,
        status: "running",
        root,
        token,
        pid: process.pid,
        ports,
        startedAt: new Date().toISOString(),
      },
      null,
      2,
    ),
    { mode: 0o600 },
  );
  monitoring = true;
  console.log("MIO-DEV listo en http://127.0.0.1:4207");
})().catch(() => {
  console.error(
    "Arranque DEV rechazado; revisar logs locales sin compartir secretos",
  );
  void stop(1);
});
process.on("SIGINT", () => void stop());
process.on("SIGTERM", () => void stop());
