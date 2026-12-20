const express = require("express");

const {
  listarVendedores,
  listarEventos,
  buscar
} = require("../controllers/explorarPublicoController");

const router = express.Router();
router.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
router.use(require('express-rate-limit').rateLimit({
  windowMs: 60000, limit: 120, standardHeaders: 'draft-8', legacyHeaders: false,
  message: { mensaje: 'Demasiadas consultas. Intenta nuevamente en un minuto.' },
}));

router.get("/vendedores", listarVendedores);
router.get("/eventos", listarEventos);
router.get("/buscar", buscar);

module.exports = router;
