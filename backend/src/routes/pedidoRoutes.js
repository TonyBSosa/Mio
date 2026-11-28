const express = require("express");

const {
  crearPedido,
  obtenerPedidos,
  obtenerPedidoPorId,
  actualizarPedido,
  actualizarPagoPedido,
  actualizarEntregaPedido,
  actualizarEntregaLote,
  eliminarPedido
} = require("../controllers/pedidoController");
const protegerRuta = require("../middlewares/authMiddleware");
const validarRol = require("../middlewares/roleMiddleware");

const router = express.Router();

router.use(protegerRuta);
router.use(validarRol("vendedor"));
router.use(require('../middlewares/expirarReservasMiddleware'));

router.post("/", require('../middlewares/verificacionMiddleware').sensible, crearPedido);
router.get("/", obtenerPedidos);
router.patch("/entrega-lote", actualizarEntregaLote);
router.get("/:id", obtenerPedidoPorId);
router.put("/:id", require('../middlewares/verificacionMiddleware').pedidoSensible, actualizarPedido);
router.patch("/:id/pago", actualizarPagoPedido);
router.patch("/:id/entrega", actualizarEntregaPedido);
router.delete("/:id", eliminarPedido);

module.exports = router;
