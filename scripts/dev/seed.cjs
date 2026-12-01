const fs = require("node:fs"),
  path = require("node:path"),
  crypto = require("node:crypto");
const { local, load, databaseConnection } = require("./config.cjs");
const ids = {
  sellerA: "507f1f77bcf86cd799439101",
  sellerB: "507f1f77bcf86cd799439102",
  buyerA: "507f1f77bcf86cd799439201",
  buyerB: "507f1f77bcf86cd799439202",
};
async function seed({ reset = false } = {}) {
  const config = load(),
    c = await databaseConnection({ allowEmpty: true });
  const mongoose = require("../../backend/node_modules/mongoose"),
    oid = (id) => new mongoose.Types.ObjectId(id);
  try {
    let access;
    const file = path.join(local, "dev-access.json");
    const existing = await c.db
      .collection("_dev_metadata")
      .findOne({ _id: "installation" });
    if (existing && !fs.existsSync(file))
      throw new Error(
        "Falta el archivo privado de acceso; no se inventan claves para cuentas existentes",
      );
    if (fs.existsSync(file)) access = JSON.parse(fs.readFileSync(file, "utf8"));
    else {
      access = {
        accounts: Object.entries(ids).map(([key, id]) => ({
          key,
          id,
          email: `${key.toLowerCase()}@mio-dev.invalid`,
          password: "DEV-" + crypto.randomBytes(20).toString("base64url"),
        })),
      };
      fs.writeFileSync(file, JSON.stringify(access, null, 2), {
        flag: "wx",
        mode: 0o600,
      });
    }
    if (reset) {
      // No dropDatabase: solo documentos de los cuatro propietarios ficticios.
      const sellers = [ids.sellerA, ids.sellerB].map(oid),
        users = Object.values(ids).map(oid);
      for (const name of [
        "productos",
        "clientes",
        "pedidos",
        "lives",
        "perfiles_vendedores",
        "solicitudes_apartado",
        "comprobantes",
      ])
        await c.db
          .collection(name)
          .deleteMany({ vendedorId: { $in: sellers } });
      await c.db
        .collection("sesiones")
        .deleteMany({ usuarioId: { $in: users } });
      await c.db.collection("usuarios").deleteMany({ _id: { $in: users } });
    }
    if (existing && !reset) return { seeded: false };
    const bcrypt = require("../../backend/node_modules/bcryptjs");
    for (const a of access.accounts)
      await c.db
        .collection("usuarios")
        .insertOne({
          _id: oid(a.id),
          nombre: `Ficticio ${a.key}`,
          email: a.email,
          password: await bcrypt.hash(a.password, 12),
          rol: a.key.startsWith("seller") ? "vendedor" : "cliente",
          estado: "activo",
          credentialVersion: crypto.randomUUID(),
          emailVerifiedAt: new Date(),
          emailVerificationRequired: false,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
    for (const [i, s] of [ids.sellerA, ids.sellerB].entries()) {
      await c.db
        .collection("perfiles_vendedores")
        .insertOne({
          vendedorId: oid(s),
          nombrePublico: `Tienda ficticia DEV ${i + 1}`,
          descripcion:
            "Datos sintéticos de integración; no realizar compras reales.",
          activo: true,
          plazoReservaDias: 3,
        });
      for (const [code, name, price] of [
        ["BL001", "Blusa ficticia", 350],
        ["VT002", "Vestido ficticio", 650],
        ["PN003", "Pieza manual ficticia", 450],
      ])
        await c.db
          .collection("productos")
          .insertOne({
            vendedorId: oid(s),
            codigo: code,
            nombre: name,
            precio: price,
            estado: "activo",
            createdAt: new Date(),
            updatedAt: new Date(),
          });
      await c.db
        .collection("clientes")
        .insertOne({
          vendedorId: oid(s),
          usuarioId: oid(ids.buyerA),
          nombre: "Comprador ficticio A",
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      await c.db
        .collection("lives")
        .insertOne({
          vendedorId: oid(s),
          nombre: "LIVE ficticio DEV",
          descripcion: "Registro comercial local. No conectado a TikTok.",
          estado: "activo",
          createdAt: new Date(),
          updatedAt: new Date(),
        });
    }
    await c.db
      .collection("_dev_metadata")
      .updateOne(
        { _id: "installation" },
        {
          $set: {
            instanceId: config.instanceId,
            profile: "MIO-DEV-7.0",
            fixtureOwnerIds: Object.values(ids),
            seededAt: new Date(),
          },
        },
        { upsert: true },
      );
    return { seeded: true };
  } finally {
    await c.close();
  }
}
module.exports = { seed, ids };
