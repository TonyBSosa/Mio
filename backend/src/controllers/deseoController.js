const service = require("../services/deseoService");
const responder = (accion) => async (req, res) => {
  try {
    res.json(await accion(req));
  } catch (e) {
    res
      .status(e.status || 500)
      .json({
        mensaje: e.mensaje || "No se pudo consultar la lista de deseos",
      });
  }
};
module.exports = {
  perfil: responder((req) => service.perfil(req.usuario, req.query.pagina)),
  listar: responder((req) => service.listar(req.usuario, req.query.vendedorId)),
  guardar: responder((req) =>
    service.guardar(req.usuario, req.params.productoId),
  ),
  quitar: responder((req) =>
    service.quitar(req.usuario, req.params.productoId),
  ),
  vendedor: responder((req) => service.vendedor(req.usuario, req.query.pagina)),
};
