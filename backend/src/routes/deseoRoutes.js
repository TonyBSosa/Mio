const router = require("express").Router();
const c = require("../controllers/deseoController"),
  rol = require("../middlewares/roleMiddleware");
router.use(require("../middlewares/authMiddleware"));
router.get("/perfil", rol("cliente"), c.perfil);
router.get("/vendedor", rol("vendedor"), c.vendedor);
router.get("/", rol("cliente"), c.listar);
router.put(
  "/:productoId",
  require("../middlewares/verificacionMiddleware").sensible,
  rol("cliente"),
  c.guardar,
);
router.delete(
  "/:productoId",
  require("../middlewares/verificacionMiddleware").sensible,
  rol("cliente"),
  c.quitar,
);
module.exports = router;
