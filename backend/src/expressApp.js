const expressFramework = require("express");
const cors = require("cors");

const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const clienteRoutes = require("./routes/clienteRoutes");
const liveRoutes = require("./routes/liveRoutes");
const productoRoutes = require("./routes/productoRoutes");
const pedidoRoutes = require("./routes/pedidoRoutes");
const resumenRoutes = require("./routes/resumenRoutes");
const perfilVendedorRoutes = require("./routes/perfilVendedorRoutes");
const catalogoPublicoRoutes = require("./routes/catalogoPublicoRoutes");
const explorarPublicoRoutes = require("./routes/explorarPublicoRoutes");

const expressApp = expressFramework();
expressApp.disable('x-powered-by');
expressApp.use(require('./middlewares/securityHeaders'));
const operational = require('./middlewares/operationalMiddleware');
expressApp.use(operational.requestLog);
try { expressApp.use(require('./infra/httpCollector').httpCollector.middleware()); } catch { /* No afectar comercio si falla infra */ }
require('./services/processDiagnostics').observeDatabase(require('mongoose').connection);
try { require('./infra/mongoCollector').mongoCollector.observe(require('mongoose').connection); } catch { /* No afectar comercio */ }
require('./services/adminExpirationWorker').start();
require('./services/notificacionReservaService').start();
// Render termina TLS en su proxy. Configurar el numero de saltos del despliegue.
expressApp.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS || 0));

const allowedOrigins = (process.env.CORS_ORIGINS || (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:4200'))
  .split(',').map((origin) => origin.trim()).filter(Boolean);
expressApp.use(cors({ origin: allowedOrigins }));
expressApp.use(expressFramework.json());
expressApp.get('/api/salud', require('./services/healthService').createHealthHandler());

expressApp.get("/", (req, res) => {
  res.send("API MIO funcionando");
});

if (process.env.MIO_BETA_PROFILE) {
  const settings = require('./config/renderBetaConfig');
  const config = settings.configuration();
  const enabled = () => settings.enabled(config);
  if (config.oauth) {
    const routes = require('./services/tiktokStagingRuntime').createRoutes(config.oauth, enabled,
      { trustProxy: 1, serviceName: 'MIO beta Login Kit Sandbox',liveProfile:!!require('./config/liveObservationConfig').configuration() });
    expressApp.use('/api/auth/tiktok', routes.local);
    // Delegar sin recortar la URL; el 404 del gateway nunca intercepta otras API.
    expressApp.use((req, res, next) => ['/auth/tiktok/start','/auth/tiktok/callback'].includes(req.path)
      ? routes.publicApp(req, res, next) : next());
  } else {
    expressApp.get('/api/auth/tiktok/status', (_, res) => res.set('Cache-Control', 'no-store')
      .json({ enabled: false, linkingEnabled: false }));
  }
}

expressApp.use("/api/auth", authRoutes);
expressApp.use("/api/usuarios", userRoutes);
expressApp.use("/api/clientes", clienteRoutes);
expressApp.use("/api/lives", liveRoutes);
expressApp.use("/api/productos", productoRoutes);
expressApp.use("/api/pedidos", pedidoRoutes);
expressApp.use("/api/deseos", require("./routes/deseoRoutes"));
expressApp.use('/api/solicitudes-apartado', require('./routes/solicitudApartadoRoutes'));
expressApp.use('/api/carrito', require('./routes/carritoRoutes'));
expressApp.use('/api/solicitudes-apartado/:id/comprobantes', require('./routes/comprobanteRoutes'));
expressApp.use("/api/resumen", resumenRoutes);
expressApp.use("/api/perfil-vendedor", perfilVendedorRoutes);
expressApp.use("/api/public/catalogo", catalogoPublicoRoutes);
expressApp.use("/api/public/explorar", explorarPublicoRoutes);
expressApp.use("/api/admin/infra", require("./infra/infraRoutes"));

// Errores de parser y rechazos async no deben responder con stack o texto del motor.
expressApp.use(operational.errorHandler);

module.exports = expressApp;
