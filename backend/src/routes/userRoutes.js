const router = require("express").Router();
const service = require("../services/adminAccountService");
router.use(
  require("../middlewares/authMiddleware"),
  require("../middlewares/roleMiddleware")("admin"),
);
router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
const handle = (fn) => async (req, res) => {
  try {
    res.json(await fn(req));
  } catch (e) {
    res
      .status(
        [400, 401, 403, 404, 409, 429].includes(e.status) ? e.status : 503,
      )
      .json({
        mensaje: e.status
          ? e.mensaje
          : "Administración no disponible; consulta el estado antes de reintentar",
      });
  }
};
router.get(
  "/",
  handle((req) => service.list(req.query)),
);
router.get(
  "/:id",
  handle((req) => service.detail(req.params.id)),
);
router.get(
  "/:id/historial",
  handle((req) => service.history(req.params.id, req.query)),
);
const limit = require("express-rate-limit").rateLimit({
  windowMs: 60000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { mensaje: "Espera antes de realizar más acciones administrativas" },
});
router.post(
  "/:id/acciones/:accion",
  limit,
  require("../middlewares/verificacionMiddleware").sensible,
  handle((req) =>
    service.act(req.params.id, req.params.accion, req.body, {
      id: req.usuario._id,
      sid: req.sesionId,
    }),
  ),
);
router.use((req, res) =>
  res
    .status(405)
    .json({ mensaje: "Utiliza las acciones administrativas de ADM-01" }),
);
module.exports = router;
