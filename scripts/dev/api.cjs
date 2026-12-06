const { load, childEnv, databaseConnection, ports } = require("./config.cjs");
(async () => {
  const config = load();
  for (const key of Object.keys(process.env))
    if (/^(SMTP_|SUPABASE_|TIKTOK_|MIO_.*TEST_URI|MIO_.*MONGOD)/.test(key))
      delete process.env[key];
  Object.assign(process.env, childEnv(config));
  const demo = require('./cabina-demo.cjs').apply(config);
  if (demo) {
    const marker = JSON.parse(require('node:fs').readFileSync(require('node:path').join(require('./config.cjs').local, 'cabina-demo.json'), 'utf8'));
    process.env.MIO_CABINA_DEMO_UNTIL = String(marker.until);
  }
  const check = await databaseConnection();
  await check.close();
  const adapters = require("./adapters.cjs").install(config);
  const mongoose = require("../../backend/node_modules/mongoose");
  await mongoose.connect(config.MONGO_URI);
  const express = require("../../backend/node_modules/express"),
    app = express();
  app.disable("x-powered-by");
  app.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (!["127.0.0.1:3007", "localhost:3007"].includes(req.headers.host))
      return res.sendStatus(403);
    next();
  });
  app.get("/__dev/health", (_, res) =>
    res.json({
      environment: "MIO-DEV-7.0",
      instanceId: config.instanceId,
      mongoReplica: "mioDev7",
      flags: require('../../backend/src/config/experimentalFlags').experimentalFlags(),
      cabinaDemo: demo,
      providers: { smtp: "SIMULATED", storage: "SIMULATED" },
      ...adapters.counts(),
    }),
  );
  app.get("/__dev/image/:token", adapters.image);
  adapters.mailbox.mount(app);
  app.use(require('../../backend/node_modules/cors')({ origin: config.CORS_ORIGINS.split(',') }));
  app.use('/api/cabina', express.json({ limit: '16kb' }));
  const http = require('node:http').createServer(app);
  const cabina = require('../../backend/src/live/cabinaService').createCabinaService();
  require('../../backend/src/live/lifecycle').install(cabina);
  const transport = require('../../backend/src/live/transport').installCabina(http, app, cabina, { origins: config.CORS_ORIGINS.split(',') });
  const buyerLink = require('../../backend/src/services/buyerLiveLinkService').createBuyerLiveLinkService({context:cabina.linkingContext});
  app.use('/api/buyer-live-link',require('../../backend/src/routes/buyerLiveLinkRoutes').createBuyerLiveLinkRoutes(buyerLink,{origins:config.CORS_ORIGINS.split(',')}));
  const oauth = await require("./oauth-runtime.cjs").install(app, config);
  app.get("/api/auth/tiktok/status", (_, res) => res.json({ enabled: false }));
  app.use(require("../../backend/src/expressApp"));
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const status = error.type === 'entity.parse.failed' ? 400 : error.status === 413 ? 413 : 503;
    res.status(status).json({ mensaje: status === 400 ? 'Solicitud inválida' : status === 413 ? 'Solicitud demasiado grande' : 'Operación no disponible' });
  });
  let mailboxClose;
  http.listen(ports.api, "127.0.0.1", () => {
    mailboxClose = adapters.mailbox.publish(require('./config.cjs').local, config.instanceId);
    console.log(
      "MIO-DEV API loopback 3007; SMTP/storage simulados; LIVE real deshabilitado",
    );
  });
  let closing = false;
  const stop = async () => {
    if (closing) return;
    closing = true;
    mailboxClose?.();
    await oauth?.close();
    await transport.close();
    if (http.listening) await new Promise((r) => http.close(r));
    adapters.clear();
    await mongoose.disconnect();
    process.exit(0);
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
})().catch(() => {
  console.error("MIO-DEV API no inició: validación aislada fallida");
  process.exit(1);
});
