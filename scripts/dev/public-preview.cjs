// QA local: artefactos de producción, referencia aprobada y métricas de laboratorio.
// No forma parte del backend público ni descarga herramientas/proveedores.
const fs = require("node:fs"),
  path = require("node:path"),
  http = require("node:http");
const { root, local, load } = require("./config.cjs");
const config = load();
const args = process.argv.slice(2);
if (args.length && (args.length !== 1 || args[0] !== '--candidate-only'))
  throw Error('Usa sin argumentos o --candidate-only');
const roots = [
  path.join(root, "frontend/dist/mio/browser"),
  ...(!args.length ? [path.join(local, "approved-2a34a99/frontend/dist/mio/browser")] : []),
];
const directory = path.join(local, "public-qa");
function observe(run) {
  const supported = PerformanceObserver.supportedEntryTypes || [];
  let lcp = null,
    cls = 0,
    session = 0,
    start = 0,
    last = 0;
  const interactions = new Map();
  let inputs = 0,
    swActive = 0,
    swControlled = 0;
  if (navigator.serviceWorker)
    navigator.serviceWorker.ready
      .then((r) => {
        swActive = r.active?.state === "activated" ? 1 : 0;
        swControlled = navigator.serviceWorker.controller ? 1 : 0;
        send();
      })
      .catch(() => {});
  const watchers = [];
  const watch = (type, fn, extra = {}) => {
    if (!supported.includes(type)) return;
    const observer = new PerformanceObserver((list) => fn(list.getEntries()));
    observer.observe({ type, buffered: true, ...extra });
    watchers.push({ observer, fn });
  };
  watch("largest-contentful-paint", (entries) => {
    for (const e of entries) lcp = e.startTime;
  });
  watch("layout-shift", (entries) => {
    for (const e of entries)
      if (!e.hadRecentInput) {
        if (last && e.startTime - last < 1000 && e.startTime - start < 5000)
          session += e.value;
        else {
          session = e.value;
          start = e.startTime;
        }
        last = e.startTime;
        cls = Math.max(cls, session);
      }
  });
  watch(
    "event",
    (entries) => {
      for (const e of entries)
        if (e.interactionId)
          interactions.set(
            e.interactionId,
            Math.max(interactions.get(e.interactionId) || 0, e.duration),
          );
    },
    { durationThreshold: 16 },
  );
  for (const name of ["click", "keydown"])
    addEventListener(name, () => inputs++, { passive: true, capture: true });
  function send() {
    for (const { observer, fn } of watchers) fn(observer.takeRecords());
    const ordered = [...interactions.values()].sort((a, b) => b - a);
    const count = Math.max(
      performance.interactionCount || 0,
      interactions.size,
    );
    const navigation = performance.getEntriesByType("navigation")[0];
    const payload = {
      run,
      lcp,
      cls: supported.includes("layout-shift") ? cls : null,
      inp: ordered.length
        ? ordered[Math.min(Math.floor(count / 50), ordered.length - 1)]
        : null,
      inpUpperBound:
        !ordered.length && inputs && supported.includes("event") ? 16 : null,
      interactions: count,
      inputEvents: inputs,
      fcp:
        performance.getEntriesByName("first-contentful-paint")[0]?.startTime ??
        null,
      ttfb: navigation ? navigation.responseStart - navigation.startTime : null,
      width: innerWidth,
      height: innerHeight,
      swActive,
      swControlled,
      supported: supported.filter((x) =>
        ["event", "layout-shift", "largest-contentful-paint"].includes(x),
      ),
      userAgent: navigator.userAgent,
      method:
        "PerformanceObserver; event durationThreshold=16; CLS session windows 1s/5s",
    };
    navigator.sendBeacon(
      "/__qa/metrics",
      new Blob([JSON.stringify(payload)], { type: "application/json" }),
    );
  }
  addEventListener("pagehide", send);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") send();
  });
  setTimeout(send, 4000);
}
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".json": "application/json",
  ".css": "text/css",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json",
  ".woff2": "font/woff2",
};
const servers = [];
async function ownBackend() {
  const health = await fetch("http://127.0.0.1:3007/__dev/health", {
    signal: AbortSignal.timeout(2000),
  }).then((r) => r.json());
  if (
    health.instanceId !== config.instanceId ||
    health.providers?.smtp !== "SIMULATED" ||
    health.providers?.storage !== "SIMULATED"
  )
    throw Error("Se requiere el DEV propio y simulado");
}
async function start() {
  await ownBackend();
  fs.mkdirSync(directory, { recursive: true });
  for (const [i, folder] of roots.entries()) {
    if (!fs.existsSync(path.join(folder, "index.html")))
      throw Error("Falta el build de producción esperado");
    const port = 4307 + i;
    const server = http.createServer(async (req, res) => {
      if (
        req.headers.host !== "127.0.0.1:" + port ||
        !["127.0.0.1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress)
      ) {
        res.writeHead(403);
        res.end();
        return;
      }
      res.setHeader("X-Content-Type-Options", "nosniff");
      const url = new URL(req.url, "http://127.0.0.1:" + port);
      if (url.pathname === "/__qa/metrics" && req.method === "POST") {
        if (req.headers.origin !== "http://127.0.0.1:" + port) {
          res.writeHead(403);
          res.end();
          return;
        }
        let raw = "";
        for await (const chunk of req) {
          raw += chunk;
          if (raw.length > 8192) {
            res.writeHead(413);
            res.end();
            return;
          }
        }
        try {
          const data = JSON.parse(raw);
          if (!/^[a-z0-9-]{1,64}$/.test(data.run)) throw Error("run inválido");
          const safe = {
            run: data.run,
            port,
            measuredAt: new Date().toISOString(),
          };
          for (const key of [
            "lcp",
            "cls",
            "inp",
            "inpUpperBound",
            "interactions",
            "inputEvents",
            "fcp",
            "ttfb",
            "width",
            "height",
            "swActive",
            "swControlled",
          ])
            safe[key] = Number.isFinite(data[key]) ? data[key] : null;
          safe.supported = Array.isArray(data.supported)
            ? data.supported.filter((x) =>
                ["event", "layout-shift", "largest-contentful-paint"].includes(
                  x,
                ),
              )
            : [];
          safe.userAgent = String(data.userAgent || "").slice(0, 250);
          safe.method =
            "PerformanceObserver; event durationThreshold=16; CLS session windows 1s/5s";
          fs.writeFileSync(
            path.join(directory, data.run + ".json"),
            JSON.stringify(safe, null, 2),
          );
          res.writeHead(204);
          res.end();
        } catch {
          res.writeHead(400);
          res.end();
        }
        return;
      }
      if (url.pathname.startsWith("/api/")) {
        try {
          await ownBackend();
        } catch {
          res.writeHead(503);
          res.end();
          return;
        }
        const proxy = http.request(
          {
            hostname: "127.0.0.1",
            port: 3007,
            path: req.url,
            method: req.method,
            headers: { ...req.headers, host: "127.0.0.1:3007" },
          },
          (upstream) => {
            res.writeHead(upstream.statusCode, upstream.headers);
            upstream.pipe(res);
          },
        );
        proxy.on("error", () => {
          if (!res.headersSent) res.writeHead(503);
          res.end();
        });
        req.pipe(proxy);
        return;
      }
      if (!["GET", "HEAD"].includes(req.method)) {
        res.writeHead(405);
        res.end();
        return;
      }
      let filename;
      try {
        filename = path.resolve(folder, "." + decodeURIComponent(url.pathname));
      } catch {
        res.writeHead(400);
        res.end();
        return;
      }
      if (filename !== folder && !filename.startsWith(folder + path.sep)) {
        res.writeHead(403);
        res.end();
        return;
      }
      if (!fs.existsSync(filename) || fs.statSync(filename).isDirectory())
        filename = path.join(folder, "index.html");
      let data = fs.readFileSync(filename);
      res.setHeader(
        "Content-Type",
        mime[path.extname(filename)] || "application/octet-stream",
      );
      if (filename.endsWith("index.html")) {
        res.setHeader("Cache-Control", "no-store");
        const run = url.searchParams.get("qaRun");
        // Solo medición explícita con bypass de SW; el manifest y los recursos PWA permanecen originales.
        if (
          run &&
          /^[a-z0-9-]{1,64}$/.test(run) &&
          url.searchParams.get("ngsw-bypass") === "true"
        )
          data = Buffer.from(
            data
              .toString()
              .replace(
                "<head>",
                "<head><script>(" +
                  observe.toString() +
                  ")(" +
                  JSON.stringify(run) +
                  ")</script>",
              ),
          );
      } else res.setHeader("Cache-Control", "public, max-age=3600");
      res.end(req.method === "HEAD" ? undefined : data);
    });
    await new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen(port, "127.0.0.1", resolve);
    });
    servers.push(server);
  }
  fs.writeFileSync(
    path.join(local, "public-preview.json"),
    JSON.stringify({
      pid: process.pid,
      root,
      ports: roots.map((_, index) => 4307 + index),
      startedAt: new Date().toISOString(),
    }),
  );
  console.log(
    args.length ? "QA candidata 127.0.0.1:4307. API solo DEV propio; sin referencia comparativa." :
      "QA producción integrada 127.0.0.1:4307; referencia aprobada 127.0.0.1:4308. API solo DEV propio.",
  );
}
const stop = () =>
  Promise.all(servers.map((s) => new Promise((r) => s.close(r)))).then(() =>
    process.exit(),
  );
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
start().catch((e) => {
  console.error(e.message);
  for (const s of servers) s.close();
  process.exitCode = 1;
});
