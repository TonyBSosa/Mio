const router = require('express').Router();
const service = require('../services/carritoService').createCarritoService();
router.use(require('../middlewares/authMiddleware'));
router.use(require('../middlewares/roleMiddleware')('cliente'));
router.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
const handle = fn => async (req, res) => {
  try { res.json(await fn(req)); }
  catch (e) { res.status(e.status || 503).json({ mensaje: e.status ? e.message : 'No se pudo procesar el carrito' }); }
};
router.get('/', handle(req => service.consultar(req.usuario)));
router.post('/revisar', handle(req => service.revisar(req.body, req.usuario)));
router.post('/confirmar', require('../middlewares/verificacionMiddleware').sensible, handle(req => service.confirmar(req.body, req.usuario)));
router.post('/cancelar', handle(req => service.cancelar(req.body, req.usuario)));
module.exports = router;
