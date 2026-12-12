const express = require("express");

const {
  obtenerResumenPorLive
} = require("../controllers/resumenController");
const protegerRuta = require("../middlewares/authMiddleware");
const validarRol = require("../middlewares/roleMiddleware");

const router = express.Router();

router.use(protegerRuta);
router.use(validarRol("vendedor"));

router.get('/exportar', require('../controllers/resumenController').exportar);

router.get('/indicadores', require('../controllers/resumenController').obtenerIndicadores);

router.get("/live/:liveId", obtenerResumenPorLive);

module.exports = router;
