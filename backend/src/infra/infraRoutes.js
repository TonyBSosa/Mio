const router = require('express').Router();
const makeLimiter = (limit, msg) =>
  require('express-rate-limit').rateLimit({
    windowMs: 60000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { mensaje: msg },
  });
const readLimit = makeLimiter(120, 'Demasiadas consultas administrativas; espera unos segundos');
const rateLimit = makeLimiter(20, 'Espera antes de realizar más cambios administrativos');
const auth = require('../middlewares/authMiddleware');
const role = require('../middlewares/roleMiddleware');
const ctrl = require('./infraController');

router.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store, max-age=0');
  if (!require('./config').isEnabled()) return res.sendStatus(404);
  next();
});
router.use(auth, role('admin'), readLimit);
router.use((req, res, next) => {
  if (process.env.NODE_ENV === 'production' && !require('./config').persistenceEnabled() &&
      !['GET', 'HEAD'].includes(req.method)) {
    return res.status(403).json({ mensaje: 'Centro de Control en modo de solo lectura' });
  }
  next();
});

router.get('/overview', ctrl.overview);
router.get('/runtime', ctrl.runtime);
router.get('/http', ctrl.http);
router.get('/socket', ctrl.socket);
router.get('/database', ctrl.database);
router.get('/health', ctrl.health);
router.get('/live', ctrl.live);
router.get('/live/:id', ctrl.liveDetail);
router.get('/providers', ctrl.providers);
router.put('/providers/:id', rateLimit, ctrl.updateProvider);
router.get('/providers/:id/history', ctrl.providerHistory);
router.get('/capacity', ctrl.capacity);
router.get('/costs', ctrl.costs);
router.put('/costs/config', rateLimit, ctrl.updateCostsConfig);
router.post('/costs/simulate', rateLimit, ctrl.simulateCosts);
router.post('/costs/scenarios', rateLimit, ctrl.saveCostScenario);
router.delete('/costs/scenarios/:id', rateLimit, ctrl.deleteCostScenario);
router.post('/costs/ledger', rateLimit, ctrl.addLedgerEntry);
router.get('/profitability', ctrl.profitability);
router.post('/profitability/simulate', rateLimit, ctrl.simulateProfitability);
router.post('/profitability/scenarios', rateLimit, ctrl.saveProfitabilityScenario);
router.post('/profitability/scenarios/:id/duplicate', rateLimit, ctrl.duplicateProfitabilityScenario);
router.delete('/profitability/scenarios/:id', rateLimit, ctrl.deleteProfitabilityScenario);
router.get('/growth', ctrl.growth);
router.post('/growth/founders-plan', rateLimit, ctrl.planFounders);
router.get('/alerts', ctrl.alerts);
router.put('/alerts/rules/:ruleId', rateLimit, ctrl.updateAlertRule);
router.put('/alerts/incidents/:id/state', rateLimit, ctrl.updateIncidentState);
router.put('/alerts/preferences', rateLimit, ctrl.updateAlertPreferences);
router.post('/alerts/test-notify', rateLimit, ctrl.testAlertNotify);
router.get('/retention', ctrl.retention);
router.put('/retention/config', rateLimit, ctrl.updateRetentionConfig);
router.post('/retention/cleanup', rateLimit, ctrl.cleanupRetention);
router.post('/retention/flush', rateLimit, ctrl.flushRetention);

module.exports = router;
