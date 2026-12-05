// El CRUD anterior no puede eludir motivo, autorización transaccional ni auditoría.
const repo = require("../repositories/userRepository");
const retired = async () => {
  throw Object.assign(new Error("Utiliza acciones ADM-01 con motivo"), {
    status: 405,
    mensaje: "Utiliza acciones ADM-01 con motivo",
  });
};
module.exports = {
  crearUsuario: retired,
  actualizarUsuario: retired,
  actualizarEstadoUsuario: retired,
  eliminarUsuario: retired,
  listarUsuarios: () => repo.listarUsuarios(),
  obtenerUsuarioPorId: async (id) => {
    if (!require("mongoose").isObjectIdOrHexString(id))
      throw Object.assign(new Error("ID inválido"), { status: 400 });
    const u = await repo.buscarPorId(id);
    if (!u || u.deletedAt)
      throw Object.assign(new Error("Usuario no encontrado"), { status: 404 });
    return u;
  },
};
