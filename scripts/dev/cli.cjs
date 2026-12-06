const fs = require("node:fs"),
  path = require("node:path");
const { spawn } = require("node:child_process");
const { root, local, ports, setup, load, childEnv } = require("./config.cjs");
const runtime = () =>
  JSON.parse(fs.readFileSync(path.join(local, "runtime.json"), "utf8"));
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
async function control(action) {
  const c = load(),
    r = runtime();
  if (r.instanceId !== c.instanceId || r.status !== "running")
    throw new Error("No hay supervisor propio activo");
  const result = await fetch(`http://127.0.0.1:${ports.control}/${action}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${r.token}` },
    signal: AbortSignal.timeout(15000),
  });
  if (!result.ok) throw new Error("Operación rechazada");
}
(async () => {
  const command = process.argv[2];
  if (command === "setup") {
    setup();
    console.log(
      "Configuración privada DEV creada o validada. No se leen configuraciones existentes de MIO/POC.",
    );
    return;
  }
  const c = load();
  if (command === "status") {
    let r;
    let health;
    try {
      r = runtime();
    } catch {}
    try {
      health = await fetch(`http://127.0.0.1:${ports.api}/__dev/health`, { signal: AbortSignal.timeout(1500) }).then(r => r.json());
      if (health.instanceId !== c.instanceId) health = undefined;
    } catch {}
    console.log(
      JSON.stringify({
        environment: "MIO-DEV-7.0",
        state: r?.status || "not_started",
        web: `http://127.0.0.1:${ports.web}`,
        api: ports.api,
        mongo: ports.mongo,
        flags: health?.flags || c.flags,
        defaultFlags: c.flags,
        cabinaDemoActive: health?.cabinaDemo || false,
      }),
    );
    return;
  }
  if (command === "stop" || command === "reset") {
    await control(command);
    if (command === "stop") {
      for (let i = 0; i < 60; i++) {
        if (runtime().status === "stopped") break;
        await pause(250);
      }
      if (runtime().status !== "stopped")
        throw new Error("El cierre aún no se confirmó");
    }
    console.log(
      command === "stop"
        ? "MIO-DEV detenido; otros proyectos intactos"
        : "Fixtures propias restablecidas; datos ajenos conservados",
    );
    return;
  }
  if (command === "seed") {
    await require("./seed.cjs").seed();
    console.log("Fixtures propias inicializadas o ya presentes");
    return;
  }
  if (command === "start") {
    try {
      const r = runtime();
      if (r.status === "running" || r.status === "starting") {
        const h = await fetch(`http://127.0.0.1:${ports.api}/__dev/health`, {
          signal: AbortSignal.timeout(1500),
        }).then((x) => x.json());
        if (h.instanceId === c.instanceId) {
          console.log(`MIO-DEV ya está activo: http://127.0.0.1:${ports.web}`);
          return;
        }
      }
    } catch {}
    const fd = fs.openSync(path.join(local, "supervisor.log"), "a");
    const child = spawn(
      process.execPath,
      [path.join(root, "scripts/dev/supervisor.cjs")],
      {
        cwd: root,
        env: childEnv(c),
        windowsHide: true,
        detached: true,
        stdio: ["ignore", fd, fd],
      },
    );
    fs.closeSync(fd);
    child.unref();
    for (let i = 0; i < 240; i++) {
      await pause(250);
      let r;
      try {
        r = runtime();
      } catch {}
      if (r?.pid === child.pid && r.status === "running") {
        console.log(`MIO-DEV listo: http://127.0.0.1:${ports.web}`);
        return;
      }
      if (r?.pid === child.pid && r.status === "stopped") break;
    }
    throw new Error(
      "Arranque no confirmado. Revisar .local/supervisor.log y .local/web.log",
    );
  }
  throw new Error("Comando DEV no reconocido");
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
