const { test } = require("node:test");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const mongoose = require("mongoose");
const User = require("../src/models/users");
const Session = require("../src/models/sesion");
const Profile = require("../src/models/perfilVendedor");
const Audit = require("../src/models/auditoriaAdministrativa");
const Recovery = require("../src/models/recuperacion");
const admin = require("../src/services/adminAccountService");
const credentials = require("../src/services/credentialService");
const mail = require("../src/services/correoService");
const sessions = require("../src/services/sessionService");
const auth = require("../src/middlewares/authMiddleware");
const binary = process.env.MIO_ADM_MONGOD;

test(
  "ADM-01: autorización, transacciones, restricciones y correo en replica desechable",
  { skip: !binary },
  async (t) => {
    assert.ok(
      path.isAbsolute(binary) && fs.existsSync(binary),
      "Binario local explícito",
    );
    const tmp = path.resolve(__dirname, "../../tmp");
    fs.mkdirSync(tmp, { recursive: true });
    const dbpath = fs.mkdtempSync(path.join(tmp, "adm-01-"));
    const name = "mio_pruebas_adm_" + crypto.randomBytes(16).toString("hex");
    const direct =
      "mongodb://127.0.0.1:27198/" + name + "?directConnection=true";
    const mongo = spawn(
      binary,
      [
        "--dbpath",
        dbpath,
        "--port",
        "27198",
        "--bind_ip",
        "127.0.0.1",
        "--replSet",
        "mioAdm01",
        "--logpath",
        path.join(dbpath, "mongod.log"),
      ],
      {
        windowsHide: true,
        stdio: "ignore",
        env: {
          SystemRoot: process.env.SystemRoot,
          TEMP: process.env.TEMP,
          TMP: process.env.TMP,
        },
      },
    );
    let startup,
      own = false;
    mongo.on("error", (e) => {
      startup = e;
    });
    const closed = new Promise((resolve) => mongo.once("close", resolve));
    t.after(async () => {
      await mongoose.disconnect();
      mongo.kill();
      await closed;
      const target = path.resolve(dbpath);
      assert.ok(target.startsWith(tmp + path.sep + "adm-01-"));
      if (own) fs.rmSync(target, { recursive: true, force: true });
    });
    for (let i = 0; i < 30; i++) {
      if (startup) throw startup;
      try {
        await mongoose.connect(direct, {
          autoIndex: false,
          autoCreate: false,
          serverSelectionTimeoutMS: 400,
        });
        break;
      } catch {
        if (mongo.exitCode !== null)
          throw new Error("Mongo aislado no pudo iniciar");
      }
    }
    assert.equal(mongoose.connection.readyState, 1);
    const opts = await mongoose.connection.db
      .admin()
      .command({ getCmdLineOpts: 1 });
    assert.equal(path.resolve(opts.parsed.storage.dbPath), dbpath);
    own = true;
    await mongoose.connection.db
      .admin()
      .command({
        replSetInitiate: {
          _id: "mioAdm01",
          members: [{ _id: 0, host: "127.0.0.1:27198" }],
        },
      });
    let primary = false;
    for (let i = 0; i < 100; i++) {
      if (
        (await mongoose.connection.db.admin().command({ hello: 1 }))
          .isWritablePrimary
      ) {
        primary = true;
        break;
      }
      await new Promise((r) => setTimeout(r, 100));
    }
    assert.ok(primary);
    await mongoose.disconnect();
    await mongoose.connect(
      "mongodb://127.0.0.1:27198/" + name + "?replicaSet=mioAdm01",
      { autoIndex: false, autoCreate: false },
    );
    for (const model of [User, Session, Profile, Audit, Recovery]) {
      await model.createCollection();
      await model.createIndexes();
    }
    process.env.JWT_SECRET = "ADM-01-solo-pruebas-sinteticas";
    process.env.EMAIL_VERIFICATION_LEGACY_MODE = "off";
    const password = "Frase sintética para ADM 2026";
    const hash = await require("../src/services/passwordPolicy").hashPassword(
      password,
    );
    const fixture = (extra) =>
      User.create({
        nombre: "Cuenta sintética",
        email: crypto.randomUUID() + "@example.invalid",
        password: hash,
        rol: "cliente",
        estado: "activo",
        credentialVersion: credentials.nuevaVersion(),
        ...extra,
      });
    const actor = await fixture({ rol: "admin" });
    const actorToken = await sessions.generarToken(actor);
    const jwt = require("jsonwebtoken");
    const sid = jwt.verify(actorToken, process.env.JWT_SECRET).sid;
    const context = { id: actor._id, sid };
    const reason = { motivo: "Prueba de seguridad autorizada" };
    const action = (u, a, body = reason, c = context) =>
      admin.act(u._id, a, body, c);
    const access = async (token) => {
      let ok = false;
      await auth(
        { headers: { authorization: "Bearer " + token } },
        { status: () => ({ json() {} }) },
        () => {
          ok = true;
        },
      );
      return ok;
    };
    const app = require("../src/expressApp");
    const server = app.listen(0, "127.0.0.1");
    await new Promise((r) => server.once("listening", r));
    t.after(() => {
      server.closeAllConnections();
      server.close();
    });
    const request = (route, method = "GET", body, token = actorToken) =>
      fetch(
        "http://127.0.0.1:" + server.address().port + "/api/usuarios" + route,
        {
          method,
          headers: {
            Authorization: "Bearer " + token,
            "Content-Type": "application/json",
          },
          ...(body ? { body: JSON.stringify(body) } : {}),
        },
      );

  await t.test(
      "API exige sesión y rol activo; JWT no concede admin; CRUD anterior retirado",
      async () => {
        const user = await fixture();
        const token = await sessions.generarToken(user);
        for (const route of ["", "/" + user.id, "/" + user.id + "/historial"]) {
          assert.equal((await request(route, "GET", null, "")).status, 401);
          assert.equal((await request(route, "GET", null, token)).status, 403);
        }
        const claim = jwt.verify(token, process.env.JWT_SECRET);
        delete claim.iat;
        delete claim.exp;
        assert.equal(
          (
            await request(
              "",
              "GET",
              null,
              jwt.sign({ ...claim, rol: "admin" }, process.env.JWT_SECRET),
            )
          ).status,
          403,
        );
        assert.equal(
          (
            await request(
              "/" + user.id + "/acciones/bloquear",
              "POST",
              reason,
              token,
            )
          ).status,
          403,
        );
        for (const [method, route] of [
          ["POST", ""],
          ["PUT", "/" + user.id],
          ["DELETE", "/" + user.id],
          ["PATCH", "/" + user.id + "/estado"],
        ])
          assert.equal(
            (
              await request(route, method, {
                password: "Clave elegida",
                rol: "admin",
                estado: "activo",
              })
            ).status,
            405,
          );
        await Session.updateOne(
          { _id: sid },
          { $set: { activeRole: "cliente" } },
        );
        assert.equal((await request("")).status, 401);
        await assert.rejects(action(user, "bloquear"), { status: 403 });
        await Session.updateOne({ _id: sid }, { $unset: { activeRole: 1 } });
      },
    );
    await t.test(
      "búsqueda literal, filtros por capacidades, paginación, ficha sanitizada y motivo obligatorio",
      async () => {
        const u = await fixture({
          nombre: "Literal .*",
          roles: ["cliente", "vendedor"],
          emailVerifiedAt: new Date(),
        });
        const page = await admin.list({
          q: ".*",
          limit: "1",
          page: "1",
          rol: "vendedor",
          verificado: "si",
        });
        assert.equal(page.total, 1);
        assert.equal(page.items[0]._id.toString(), u.id);
        for (const q of [
          { limit: "101" },
          { page: "-1" },
          { q: { $ne: null } },
          { rol: { $ne: "admin" } },
          { extra: "x" },
        ])
          await assert.rejects(admin.list(q), { status: 400 });
        const detail = await (await request("/" + u.id)).json();
        for (const key of [
          "password",
          "credentialVersion",
          "emailVerification",
          "adminRestriction",
          "accountGuard",
        ])
          assert.equal(detail[key], undefined);
        for (const b of [
          {},
          { motivo: "  " },
          { ...reason, actorId: u.id },
          { ...reason, roles: ["admin"] },
        ])
          assert.equal(
            (await request("/" + u.id + "/acciones/bloquear", "POST", b))
              .status,
            400,
          );
        await assert.rejects(
          action(u, "suspender", {
            ...reason,
            hasta: new Date(0).toISOString(),
          }),
          { status: 400 },
        );
      },
    );
    await t.test(
      "bloquear/desbloquear preserva referencias, ID, roles, verificación e inventario; invalida sesiones",
      async () => {
        const u = await fixture({
          rol: "vendedor",
          roles: ["cliente", "vendedor"],
          emailVerifiedAt: new Date(),
        });
        await Profile.create({ vendedorId: u._id, activo: true });
        const refs = [];
        for (const collection of [
          "productos",
          "clientes",
          "pedidos",
          "solicitudes_apartado",
          "comprobantes",
        ]) {
          const doc = {
            _id: new mongoose.Types.ObjectId(),
            vendedorId: u._id,
            compradorId: u._id,
            estado: "confirmada",
            precio: 123,
            reservaId: new mongoose.Types.ObjectId(),
          };
          await mongoose.connection.db.collection(collection).insertOne(doc);
          refs.push([collection, doc]);
        }
        const first = await sessions.generarToken(u),
          second = await sessions.generarToken(u);
        const before = await User.findById(u._id).select("+password").lean();
        await action(u, "bloquear");
        assert.equal(await access(first), false);
        assert.equal(await access(second), false);
        assert.equal(
          (await Profile.findOne({ vendedorId: u._id })).activo,
          false,
        );
        assert.equal(await Session.countDocuments({ usuarioId: u._id }), 0);
        await action(u, "desbloquear");
        assert.equal(await access(first), false);
        const after = await User.findById(u._id).select("+password").lean();
        for (const k of ["_id", "password", "roles", "rol", "emailVerifiedAt"])
          assert.deepEqual(after[k], before[k]);
        assert.equal(
          (await Profile.findOne({ vendedorId: u._id })).activo,
          true,
        );
        for (const [c, doc] of refs)
          assert.deepEqual(
            await mongoose.connection.db
              .collection(c)
              .findOne({ _id: doc._id }),
            doc,
          );
        const history = await admin.history(u.id, {});
        assert.equal(history.total, 2);
        for (const row of history.items) {
          assert.equal(String(row.actorId), actor.id);
          assert.equal(row.motivo, reason.motivo);
          assert.ok(row.fecha);
        }
      },
    );
    await t.test(
      "fallo de auditoría o perfil revierte estado, sesión y perfil completos",
      async (t) => {
        const u = await fixture({ rol: "vendedor" });
        await Profile.create({ vendedorId: u._id, activo: true });
        const token = await sessions.generarToken(u);
        for (const [model, method] of [
          [Audit, "create"],
          [Profile, "updateOne"],
        ]) {
          const mock = t.mock.method(model, method, async () => {
            throw new Error("fallo sintético");
          });
          await assert.rejects(action(u, "bloquear"));
          mock.mock.restore();
          assert.equal((await User.findById(u._id)).estado, "activo");
          assert.equal(await access(token), true);
          assert.equal(
            (await Profile.findOne({ vendedorId: u._id })).activo,
            true,
          );
          assert.equal(await Audit.countDocuments({ usuarioId: u._id }), 0);
        }
      },
    );
    await t.test(
      "suspensión vence una sola vez, restaura perfil previo y no resucita sesiones",
      async () => {
        const u = await fixture({ rol: "vendedor" });
        await Profile.create({ vendedorId: u._id, activo: false });
        const token = await sessions.generarToken(u);
        await action(u, "suspender", {
          ...reason,
          hasta: new Date(Date.now() + 60000).toISOString(),
        });
        assert.equal(await access(token), false);
        await User.updateOne(
          { _id: u._id },
          { $set: { "adminRestriction.hasta": new Date(Date.now() - 1000) } },
        );
        await Promise.all([admin.expireOne(u.id), admin.expireOne(u.id)]);
        assert.equal((await admin.detail(u.id)).estado, "activo");
        assert.equal(await access(token), false);
        assert.equal(
          (await Profile.findOne({ vendedorId: u._id })).activo,
          false,
        );
        assert.equal(
          await Audit.countDocuments({
            usuarioId: u._id,
            accion: "suspension-vencida",
          }),
          1,
        );
        assert.ok(
          (
            await require("../src/services/authService").login({
              email: u.email,
              password,
            })
          ).token,
        );
      },
    );
    await t.test(
      "baneo permanente y cuentas administrativas protegidas, incluidas capacidades persistentes",
      async () => {
        const u = await fixture();
        await action(u, "banear");
        await assert.rejects(action(u, "desbloquear"), { status: 409 });
        assert.equal((await admin.detail(u.id)).estado, "baneado");
        assert.equal((await User.findById(u.id)).deletedAt, null);
        const protectedUser = await fixture({
          rol: "cliente",
          roles: ["cliente", "admin"],
        });
        for (const target of [actor, protectedUser])
          for (const a of [
            "bloquear",
            "desbloquear",
            "banear",
            "revocar-sesiones",
            "recuperar-password",
          ])
            await assert.rejects(action(target, a), { status: 403 });
      },
    );
    await t.test(
      "revocación total conserva contraseña y vence sesiones emitidas en carrera",
      async (t) => {
        const u = await fixture();
        const token = await sessions.generarToken(u);
        await action(u, "revocar-sesiones");
        assert.equal(await access(token), false);
        assert.equal(
          (await User.findById(u.id).select("+password")).password,
          hash,
        );
        const current = await User.findById(u.id);
        const original = Session.create.bind(Session);
        const mock = t.mock.method(Session, "create", async (data) => {
          const row = await original(data);
          await action(u, "revocar-sesiones");
          return row;
        });
        assert.equal(await sessions.generarToken(current), null);
        mock.mock.restore();
      },
    );
    await t.test(
      "correo: intención durable antes del proveedor, aceptación real y límites compartidos",
      async (t) => {
        const u = await fixture();
        let sends = 0;
        t.mock.method(mail, "enviarRecuperacion", async (email, token) => {
          sends++;
          assert.ok(
            await Audit.exists({ usuarioId: u._id, resultado: "pendiente" }),
          );
          assert.match(token, /^[a-f0-9]{64}$/);
          return { accepted: [email] };
        });
        const r = await action(u, "recuperar-password");
        assert.equal(r.resultado, "aceptado");
        assert.equal(
          (await action(u, "recuperar-password")).resultado,
          "omitido",
        );
        assert.equal(sends, 1);
        const raw = JSON.stringify(await admin.history(u.id, {}));
        assert.doesNotMatch(
          raw,
          /tokenHash|credentialVersion|password":|https?:/,
        );
      },
    );
    await t.test(
      "reenvío de verificación reutiliza pruebas, no fuerza verificación y no revela enlace",
      async (t) => {
        const u = await fixture({ emailVerificationRequired: true });
        t.mock.method(mail, "enviarVerificacion", async (email) => ({
          accepted: [email],
        }));
        assert.equal(
          (await action(u, "reenviar-verificacion")).resultado,
          "aceptado",
        );
        const saved = await User.findById(u.id);
        assert.equal(saved.emailVerifiedAt, null);
        assert.ok(saved.emailVerification.hash);
      },
    );
    await t.test(
      "rechazo, timeout y fallo al persistir resultado no anuncian correo entregado ni reenvían",
      async (t) => {
        for (const [code, expected] of [
          ["EAUTH", "fallido"],
          ["EDELIVERYTIMEOUT", "desconocido"],
          ["EPROVIDER", "desconocido"],
        ]) {
          const u = await fixture();
          const mock = t.mock.method(mail, "enviarRecuperacion", async () => {
            throw Object.assign(new Error("detalle privado"), { code });
          });
          assert.equal(
            (await action(u, "recuperar-password")).resultado,
            expected,
          );
          mock.mock.restore();
        }
        const u = await fixture();
        let sends = 0;
        t.mock.method(mail, "enviarRecuperacion", async (email) => {
          sends++;
          return { accepted: [email] };
        });
        const mock = t.mock.method(Audit, "updateOne", async () => {
          throw new Error("persistencia");
        });
        await assert.rejects(action(u, "recuperar-password"), { status: 503 });
        mock.mock.restore();
        assert.equal(sends, 1);
        assert.ok(
          await Audit.exists({ usuarioId: u._id, resultado: "pendiente" }),
        );
      },
    );
    await t.test(
      "correo idéntico conserva verificación y versión; repositorio no trunca capacidades",
      async () => {
        const u = await fixture({
          roles: ["cliente", "vendedor"],
          emailVerifiedAt: new Date(),
        });
        const repo = require("../src/repositories/userRepository");
        await repo.actualizarPorId(u.id, {
          email: " " + u.email.toUpperCase() + " ",
        });
        let saved = await User.findById(u.id);
        assert.equal(+saved.emailVerifiedAt, +u.emailVerifiedAt);
        assert.equal(saved.credentialVersion, u.credentialVersion);
        await repo.actualizarPorId(u.id, { rol: "cliente" });
        saved = await User.findById(u.id);
        assert.deepEqual([...saved.roles], ["cliente", "vendedor"]);
        await repo.actualizarPorId(u.id, {
          email: crypto.randomUUID() + "@example.invalid",
        });
        assert.equal((await User.findById(u.id)).emailVerifiedAt, null);
      },
    );
    await t.test(
      "enlace solicitado por admin: solo el titular cambia contraseña; token de un uso",
      async (t) => {
        const u = await fixture();
        const old = await sessions.generarToken(u);
        let token;
        t.mock.method(mail, "enviarRecuperacion", async (email, proof) => {
          token = proof;
          return { accepted: [email] };
        });
        await action(u, "recuperar-password");
        assert.equal(
          (await User.findById(u.id).select("+password")).password,
          hash,
        );
        assert.equal(await access(old), true);
        const service = require("../src/services/authService");
        await service.restablecerPassword({
          token,
          password: "Nueva frase elegida por titular 2026",
        });
        assert.equal(await access(old), false);
        await assert.rejects(service.restablecerPassword({ token, password }), {
          status: 400,
        });
      },
    );
    await t.test(
      "fallo de intención en auditoría impide correo; DEV distingue envío simulado",
      async (t) => {
        const u = await fixture();
        let sends = 0;
        t.mock.method(mail, "enviarRecuperacion", async () => {
          sends++;
          return { simulated: true };
        });
        const mock = t.mock.method(Audit, "create", async () => {
          throw new Error("sin auditoría");
        });
        await assert.rejects(action(u, "recuperar-password"));
        mock.mock.restore();
        assert.equal(sends, 0);
        assert.equal(
          (await action(u, "recuperar-password")).resultado,
          "simulado",
        );
        assert.equal(sends, 1);
      },
    );
    await t.test('catálogo, exploración y solicitudes respetan bloqueo y vencimiento', async () => {
      const u = await fixture({ rol: 'vendedor' });
      await Profile.create({ vendedorId: u._id, activo: true, nombrePublico: 'Tienda de prueba' });
      const requests = require('../src/repositories/solicitudApartadoRepository');
      const catalog = require('../src/repositories/catalogoPublicoRepository');
      await action(u, 'bloquear');
      assert.equal(await requests.buscarVendedor(u.id), null);
      assert.equal((await catalog.buscarVendedorPorId(u.id)).estado, 'inactivo');
      await assert.rejects(require('../src/services/catalogoPublicoService').obtenerCatalogo(u.id), { status: 404 });
      assert.equal((await require('../src/services/explorarPublicoService').listarVendedores()).some(p => String(p.vendedorId) === u.id), false);
      await action(u, 'suspender', { ...reason, hasta: new Date(Date.now() + 60000).toISOString() });
      await User.updateOne({ _id: u._id }, { $set: { 'adminRestriction.hasta': new Date(Date.now() - 1000) } });
      assert.equal((await requests.buscarVendedor(u.id)).estado, 'activo');
      assert.equal((await catalog.buscarPerfilPorVendedor(u.id)).activo, true);
      assert.equal((await require('../src/services/explorarPublicoService').listarVendedores()).some(p => String(p.vendedorId) === u.id), true);
    });
    await t.test(
      "trabajador administrativo vence suspensiones sin login, conserva auditoría única",
      async () => {
        const u = await fixture();
        await action(u, "suspender", {
          ...reason,
          hasta: new Date(Date.now() + 60000).toISOString(),
        });
        await User.updateOne(
          { _id: u._id },
          { $set: { "adminRestriction.hasta": new Date(Date.now() - 1000) } },
        );
        const stop = require("../src/services/adminExpirationWorker").start({
          intervalMs: 10,
        });
        try {
          for (let i = 0; i < 100; i++) {
            if ((await User.findById(u.id)).estado === "activo") break;
            await new Promise((resolve) => setTimeout(resolve, 20));
          }
          assert.equal((await User.findById(u.id)).estado, "activo");
          assert.equal(
            await Audit.countDocuments({
              usuarioId: u._id,
              accion: "suspension-vencida",
            }),
            1,
          );
        } finally {
          stop();
        }
      },
    );
    await require('./helpers/audit-integrity-cases.cjs')(t);
  },
);
