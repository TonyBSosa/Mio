const mongoose = require("mongoose");
const User = require("../models/users"),
  Session = require("../models/sesion");
const Profile = require("../models/perfilVendedor"),
  Audit = require("../models/auditoriaAdministrativa");
const credentials = require("./credentialService");
const { roles, hasRole, roleFilter } = require("./accountRoles");
const fail = (status, mensaje) =>
  Object.assign(new Error(mensaje), { status, mensaje });
const validId = (id) => {
  if (!mongoose.isObjectIdOrHexString(id)) throw fail(400, "ID inválido");
  return id;
};
const protectedAccount = (u) => hasRole(u, "admin") || u.rol === "admin";
const state = (u) =>
  u.deletedAt
    ? "baja"
    : u.adminRestriction?.tipo ||
      (u.estado === "activo" ? "activo" : "bloqueado");
const snapshot = (u) => ({
  estado: state(u),
  hasta: u.adminRestriction?.hasta,
});
const dto = (u) => ({
  _id: u._id,
  nombre: u.nombre,
  email: u.email,
  telefono: u.telefono,
  rol: u.rol,
  roles: roles(u),
  estado: state(u),
  hasta: u.adminRestriction?.hasta,
  emailVerifiedAt: u.emailVerifiedAt || null,
  authenticationMode: u.authenticationMode || "local",
  protegida: protectedAccount(u),
  createdAt: u.createdAt,
  updatedAt: u.updatedAt,
});
const fields =
  "_id nombre email telefono rol roles estado adminRestriction deletedAt emailVerifiedAt authenticationMode createdAt updatedAt";
const transaction = (fn) =>
  mongoose.connection.transaction(fn, { writeConcern: { w: "majority" } });
async function authorize(context, session) {
  const actor = await User.findOneAndUpdate(
    { _id: validId(context.id), estado: "activo", deletedAt: null },
    { $inc: { accountGuard: 1 } },
    { session, returnDocument: "after" },
  );
  if (
    !actor ||
    !hasRole(actor, "admin") ||
    !credentials.vigente(actor) ||
    require("../config/verificacionConfig").pendienteNueva(actor)
  )
    throw fail(403, "Administrador no autorizado");
  const login = await Session.findOneAndUpdate(
    {
      _id: validId(context.sid),
      usuarioId: actor._id,
      credentialVersion: credentials.version(actor),
      expiresAt: { $gt: new Date() },
    },
    { $inc: { accountGuard: 1 } },
    { session, returnDocument: "after" },
  );
  if (!login || (login.activeRole || actor.rol) !== "admin")
    throw fail(403, "Sesión administrativa requerida");
  return actor;
}
async function expireOne(id) {
  return transaction(async (session) => {
    const u = await User.findOneAndUpdate(
      {
        _id: id,
        deletedAt: null,
        "adminRestriction.tipo": "suspendido",
        "adminRestriction.hasta": { $lte: new Date() },
      },
      { $inc: { accountGuard: 1 } },
      { session, returnDocument: "after" },
    );
    if (!u) return false;
    const before = snapshot(u);
    await Profile.updateOne(
      { vendedorId: u._id },
      { $set: { activo: u.adminRestriction.perfilActivo ?? true } },
      { session },
    );
    u.estado = "activo";
    u.adminRestriction = undefined;
    await u.save({ session });
    await Audit.create(
      [
        {
          usuarioId: u._id,
          actorTipo: "sistema",
          accion: "suspension-vencida",
          motivo: "Vencimiento de la suspensión temporal",
          fecha: new Date(),
          anterior: before,
          posterior: snapshot(u),
          resultado: "aplicado",
        },
      ],
      { session },
    );
    return true;
  });
}
async function expireDue() {
  let rows;
  do {
    rows = await User.find({
      deletedAt: null,
      "adminRestriction.tipo": "suspendido",
      "adminRestriction.hasta": { $lte: new Date() },
    })
      .select("_id")
      .limit(100)
      .lean();
    for (const u of rows) await expireOne(u._id);
  } while (rows.length === 100);
}
async function expireIfNeeded(u) {
  if (
    u?.adminRestriction?.tipo === "suspendido" &&
    +u.adminRestriction.hasta <= Date.now()
  ) {
    await expireOne(u._id);
    return User.findById(u._id);
  }
  return u;
}
function pagination(query) {
  const number = (v, fallback, max) => {
    if (v === undefined) return fallback;
    if (typeof v !== "string" || !/^[1-9][0-9]{0,5}$/.test(v) || +v > max)
      throw fail(400, "Paginación inválida");
    return +v;
  };
  return {
    page: number(query.page, 1, 10000),
    limit: number(query.limit, 20, 100),
  };
}
function listFilter(query) {
  if (
    Object.keys(query).some(
      (k) => !["page", "limit", "q", "rol", "estado", "verificado"].includes(k),
    )
  )
    throw fail(400, "Filtro inválido");
  const clauses = [];
  if (query.q !== undefined) {
    if (typeof query.q !== "string" || query.q.length > 100)
      throw fail(400, "Búsqueda inválida");
    const q = query.q.trim();
    if (q) {
      const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      clauses.push({
        $or: [
          { nombre: { $regex: escaped, $options: "i" } },
          { email: { $regex: escaped, $options: "i" } },
          ...(mongoose.isObjectIdOrHexString(q) ? [{ _id: q }] : []),
        ],
      });
    }
  }
  if (query.rol) {
    if (!["cliente", "vendedor", "admin"].includes(query.rol))
      throw fail(400, "Rol inválido");
    clauses.push(roleFilter(query.rol));
  }
  const s = query.estado;
  if (
    s &&
    !["activo", "bloqueado", "suspendido", "baneado", "baja"].includes(s)
  )
    throw fail(400, "Estado inválido");
  clauses.push(
    s === "baja" ? { deletedAt: { $ne: null } } : { deletedAt: null },
  );
  if (s === "activo")
    clauses.push({
      estado: "activo",
      "adminRestriction.tipo": { $exists: false },
    });
  else if (s === "bloqueado")
    clauses.push({
      $or: [
        { "adminRestriction.tipo": s },
        { estado: "inactivo", "adminRestriction.tipo": { $exists: false } },
      ],
    });
  else if (s && s !== "baja") clauses.push({ "adminRestriction.tipo": s });
  if (query.verificado) {
    if (!["si", "no"].includes(query.verificado))
      throw fail(400, "Verificación inválida");
    clauses.push({
      emailVerifiedAt: query.verificado === "si" ? { $ne: null } : null,
    });
  }
  return { $and: clauses };
}
async function list(query) {
  const { page, limit } = pagination(query),
    filter = listFilter(query);
  await expireDue();
  const [rows, total] = await Promise.all([
    User.find(filter)
      .select(fields)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    User.countDocuments(filter),
  ]);
  return { items: rows.map(dto), page, limit, total };
}
async function detail(id) {
  validId(id);
  const u = await expireIfNeeded(await User.findById(id).select(fields));
  if (!u) throw fail(404, "Usuario no encontrado");
  return dto(u);
}
async function history(id, query) {
  validId(id);
  if (Object.keys(query).some((k) => !["page", "limit"].includes(k)))
    throw fail(400, "Filtro inválido");
  const { page, limit } = pagination(query);
  const [items, total] = await Promise.all([
    Audit.find({ usuarioId: id })
      .sort({ fecha: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Audit.countDocuments({ usuarioId: id }),
  ]);
  return { items, total, page, limit };
}
const actions = [
  "bloquear",
  "desbloquear",
  "suspender",
  "banear",
  "revocar-sesiones",
  "reenviar-verificacion",
  "recuperar-password",
];
function validateAction(action, body) {
  if (
    !actions.includes(action) ||
    !body ||
    Object.keys(body).some(
      (k) =>
        !["motivo", ...(action === "suspender" ? ["hasta"] : [])].includes(k),
    ) ||
    typeof body.motivo !== "string" ||
    body.motivo.trim().length < 5 ||
    body.motivo.trim().length > 500 ||
    /[\x00-\x1f\x7f]/.test(body.motivo)
  )
    throw fail(400, "Acción inválida; indica un motivo de 5 a 500 caracteres");
  if (
    action === "suspender" &&
    (typeof body.hasta !== "string" ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(body.hasta) ||
      !Number.isFinite(+new Date(body.hasta)) ||
      +new Date(body.hasta) <= Date.now() ||
      +new Date(body.hasta) > Date.now() + 366 * 86400000)
  )
    throw fail(400, "Indica un vencimiento futuro, máximo 366 días");
}
async function act(id, action, body, context) {
  validId(id);
  validateAction(action, body);
  const mail = ["reenviar-verificacion", "recuperar-password"].includes(action);
  const prepared = await transaction(async (session) => {
    const actor = await authorize(context, session);
    const u = await User.findOneAndUpdate(
      { _id: id, deletedAt: null },
      { $inc: { accountGuard: 1 } },
      { session, returnDocument: "after" },
    );
    if (!u) throw fail(404, "Cuenta no disponible");
    if (protectedAccount(u))
      throw fail(
        403,
        "Cuenta administrativa protegida; requiere procedimiento separado",
      );
    if (state(u) === "baneado") throw fail(409, "El baneo es permanente");
    if (action === "suspender") validateAction(action, body);
    const before = snapshot(u);
    if (mail) {
      if (
        !credentials.vigente(u) ||
        u.authenticationMode === "external" ||
        !u.email
      )
        throw fail(409, "Cuenta sin acceso local disponible");
      if (action === "reenviar-verificacion" && u.emailVerifiedAt)
        throw fail(409, "El correo ya está verificado");
    } else {
      if (action === "desbloquear") {
        if (state(u) === "activo") throw fail(409, "La cuenta ya está activa");
        await Profile.updateOne(
          { vendedorId: u._id },
          { $set: { activo: u.adminRestriction?.perfilActivo ?? true } },
          { session },
        );
        u.estado = "activo";
        u.adminRestriction = undefined;
      } else if (action !== "revocar-sesiones") {
        const profile = await Profile.findOne({ vendedorId: u._id }).session(
          session,
        );
        const tipo = {
          bloquear: "bloqueado",
          suspender: "suspendido",
          banear: "baneado",
        }[action];
        u.adminRestriction = {
          tipo,
          ...(action === "suspender" ? { hasta: new Date(body.hasta) } : {}),
          perfilActivo:
            u.adminRestriction?.perfilActivo ?? profile?.activo ?? true,
        };
        u.estado = "inactivo";
        await Profile.updateOne(
          { vendedorId: u._id },
          { $set: { activo: false } },
          { session },
        );
      }
      u.credentialVersion = credentials.nuevaVersion();
      await u.save({ session });
      await Session.deleteMany({ usuarioId: u._id }, { session });
    }
    const [audit] = await Audit.create(
      [
        {
          usuarioId: u._id,
          actorId: actor._id,
          actorTipo: "admin",
          accion: action,
          motivo: body.motivo.trim(),
          fecha: new Date(),
          anterior: before,
          posterior: snapshot(u),
          resultado: mail ? "pendiente" : "aplicado",
        },
      ],
      { session },
    );
    return {
      auditId: audit._id,
      user: dto(u),
      email: u.email,
      cv: credentials.version(u),
    };
  });
  if (!mail) return { usuario: prepared.user, resultado: "aplicado" };
  // El proveedor se ejecuta después del commit; nunca se reenvía automáticamente.
  let result;
  try {
    result = await require(
      action === "recuperar-password"
        ? "./recuperacionService"
        : "./verificacionService",
    ).procesar(prepared.email, {
      usuarioId: id,
      credentialVersion: prepared.cv,
    });
  } catch (error) {
    result = require("./diagnosticoRecuperacion").resultadoAdministrativo(
      error,
    );
  }
  result ||= { estado: "desconocido", detalle: "sin_confirmacion" };
  try {
    const recorded = await Audit.updateOne(
      { _id: prepared.auditId, resultado: "pendiente" },
      {
        $set: {
          resultado: result.estado,
          detalle: result.detalle,
          finalizadoEn: new Date(),
        },
      },
      { writeConcern: { w: "majority" } },
    );
    if (recorded.matchedCount !== 1) throw new Error('Resultado no registrado');
  } catch {
    throw fail(
      503,
      "Resultado de correo sin confirmar en auditoría; consulta el historial y no repitas automáticamente",
    );
  }
  return {
    usuario: prepared.user,
    resultado: result.estado,
    detalle: result.detalle,
  };
}
module.exports = {
  list,
  detail,
  history,
  act,
  expireOne,
  expireDue,
  expireIfNeeded,
  dto,
  listFilter,
  validateAction,
};
