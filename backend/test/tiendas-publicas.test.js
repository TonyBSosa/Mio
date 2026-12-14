const { test } = require("node:test");
const assert = require("node:assert/strict");
const repo = require("../src/repositories/explorarPublicoRepository");
const cr = require("../src/repositories/catalogoPublicoRepository");
const service = require("../src/services/explorarPublicoService");
const catalog = require("../src/services/catalogoPublicoService");
const profile = require("../src/services/perfilVendedorService");
const admin = require("../src/services/adminAccountService");
const seller = "507f1f77bcf86cd799439101",
  hidden = "507f1f77bcf86cd799439102";

test("Directorio y búsqueda no publican identidad personal, tiendas ocultas ni contexto privado", async (t) => {
  const perfil = {
    vendedorId: seller,
    nombrePublico: "",
    descripcion: "Comercio",
    facebook: "javascript:alert(1)",
    instagram: "https://instagram.com/tienda",
    tiktok: "https://usuario:secreto@tiktok.com/tienda",
    whatsapp: "+50499887766",
    mostrarWhatsApp: false,
    enlaceLive: "https://live.example.invalid/tienda",
    email: "privado@example.invalid",
    nombre: "Nombre personal",
    modalidadesEntrega: { local: { direccion: "Privada" } },
  };
  const evento = {
    _id: "live",
    vendedorId: seller,
    nombre: "PUBLICO",
    estado: "activo",
    descripcion: "Evento",
    fecha: new Date(),
    cabina: { roomId: "privado", productosIds: ["oculto"] },
    emisorSubjectKey: "secreto",
  };
  t.mock.method(admin, "expireDue", async () => {});
  t.mock.method(repo, "listarVendedoresUsuariosActivos", async () => [
    { _id: seller, nombre: "Nombre personal" },
  ]);
  t.mock.method(repo, "listarPerfilesActivos", async () => [perfil]);
  t.mock.method(repo, "listarEventosPublicos", async () => [
    evento,
    { ...evento, vendedorId: hidden },
  ]);
  t.mock.method(repo, "buscarPerfiles", async () => []);
  t.mock.method(repo, "buscarEventos", async () => [
    evento,
    { ...evento, vendedorId: hidden },
  ]);
  const tiendas = await service.listarVendedores();
  assert.deepEqual(tiendas, [
    {
      vendedorId: seller,
      nombrePublico: "",
      descripcion: "Comercio",
      facebook: "",
      instagram: "https://instagram.com/tienda",
      tiktok: "",
      whatsapp: "",
      enlaceLive: "https://live.example.invalid/tienda",
    },
  ]);
  const eventos = await service.listarEventos();
  assert.equal(eventos.length, 1);
  assert.equal(eventos[0].nombrePublico, "");
  assert.deepEqual(
    Object.keys(eventos[0]).sort(),
    [
      "_id",
      "nombre",
      "descripcion",
      "fecha",
      "estado",
      "vendedorId",
      "nombrePublico",
    ].sort(),
  );
  const resultado = await service.buscar("PUBLICO");
  assert.equal(resultado.eventos.length, 1);
  assert.equal(resultado.vendedores.length, 0);
  assert.doesNotMatch(
    JSON.stringify([tiendas, eventos, resultado]),
    /Nombre personal|privado|secreto|roomId|productosIds|emisorSubjectKey/,
  );
  await assert.rejects(service.buscar("x".repeat(121)), { status: 400 });
  await assert.rejects(service.buscar(["texto"]), { status: 400 });
  assert.deepEqual(await service.buscar("  "), { vendedores: [], eventos: [] });
});

test("Proyección pública elimina modalidades desactivadas y URLs inseguras sin cambiar lo guardado", () => {
  for (const url of [
    "javascript:alert(1)",
    "data:text/html,x",
    "http://ejemplo.com",
    "//evil.test",
    "https://a:b@ejemplo.com",
    "https://127.0.0.1/x",
    "https://[::1]/",
    "https://intranet/",
    "https://foo.local/",
    "https://foo.internal/",
    "https://example.invalid/\\evil",
    "https://example.invalid/\nprivado",
  ])
    assert.equal(profile.urlPublica(url), "", url);
  const input = {
    nombre: "Personal",
    mostrarWhatsApp: false,
    whatsapp: "+50499999999",
    modalidadesEntrega: {
      local: {
        activo: false,
        direccion: "Mi casa",
        fotoUrl: "https://local.example.invalid/privada",
      },
      encomienda: { activo: true, empresas: "Empresa" },
    },
  };
  const output = profile.formatearPerfilPublico(input);
  assert.equal(output.nombrePublico, "");
  assert.equal(output.whatsapp, "");
  assert.equal(output.modalidadesEntrega.local.direccion, "");
  assert.equal(output.modalidadesEntrega.local.fotoUrl, "");
  assert.equal(output.modalidadesEntrega.encomienda.empresas, "Empresa");
  assert.equal(input.modalidadesEntrega.local.direccion, "Mi casa");
});

test("URL directa rechaza cuenta inexistente, inadmisible y perfil privado antes de leer inventario", async (t) => {
  t.mock.method(
    require("../src/services/expiracionReservasService"),
    "procesar",
    async () => {},
  );
  let user = null,
    perfil = null,
    lecturas = 0;
  t.mock.method(cr, "buscarVendedorPorId", async () => user);
  t.mock.method(cr, "buscarPerfilPorVendedor", async () => perfil);
  t.mock.method(cr, "listarProductosActivosPorVendedor", async () => {
    lecturas++;
    return [];
  });
  t.mock.method(cr, "listarLivesPublicosPorVendedor", async () => []);
  t.mock.method(
    require("../src/live/catalogPolicy"),
    "current",
    async () => null,
  );
  for (const u of [
    null,
    { estado: "inactivo", rol: "vendedor" },
    { estado: "activo", rol: "cliente" },
    { estado: "activo", rol: "vendedor", deletedAt: new Date() },
    { estado: "activo", rol: "vendedor", emailVerificationRequired: true },
  ]) {
    user = u;
    await assert.rejects(catalog.obtenerCatalogo(seller), { status: 404 });
  }
  user = { estado: "activo", rol: "vendedor", nombre: "Nombre privado" };
  perfil = { activo: false };
  await assert.rejects(catalog.obtenerCatalogo(seller), { status: 404 });
  assert.equal(lecturas, 0);
  perfil = null;
  assert.equal(
    (await catalog.obtenerCatalogo(seller)).perfil.nombrePublico,
    "",
  );
  assert.equal(lecturas, 1);
});

test("HTTP anónimo: API existente pública no-store, límites y operaciones privadas protegidas", async (t) => {
  t.mock.method(admin, "expireDue", async () => {});
  t.mock.method(repo, "listarVendedoresUsuariosActivos", async () => [
    { _id: seller },
  ]);
  t.mock.method(repo, "listarPerfilesActivos", async () => [
    { vendedorId: seller, nombrePublico: "Comercio público" },
  ]);
  for (const campo of [
    "listarEventosPublicos",
    "buscarPerfiles",
    "buscarEventos",
  ])
    t.mock.method(repo, campo, async () => []);
  const app = require("express")();
  app.use(require("express").json());
  app.use(
    "/api/public/explorar",
    require("../src/routes/explorarPublicoRoutes"),
  );
  for (const [ruta, archivo] of [
    ["carrito", "carrito"],
    ["deseos", "deseo"],
    ["solicitudes-apartado", "solicitudApartado"],
    ["perfil-vendedor", "perfilVendedor"],
    ["pedidos", "pedido"],
    ["reservas/:id/comprobantes", "comprobante"],
  ])
    app.use("/api/" + ruta, require("../src/routes/" + archivo + "Routes"));
  const server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  t.after(() => new Promise((r) => server.close(r)));
  const base = "http://127.0.0.1:" + server.address().port + "/api";
  for (const ruta of [
    "/public/explorar/vendedores",
    "/public/explorar/eventos",
    "/public/explorar/buscar?texto=tienda",
  ]) {
    const r = await fetch(base + ruta);
    assert.equal(r.status, 200);
    assert.equal(r.headers.get("cache-control"), "no-store");
    await r.json();
  }
  assert.equal(
    (await fetch(base + "/public/explorar/buscar?texto=" + "x".repeat(121)))
      .status,
    400,
  );
  assert.equal(
    (await fetch(base + "/public/explorar/buscar?texto=a&texto=b")).status,
    400,
  );
  for (const [ruta, method] of [
    ["/carrito", "GET"],
    ["/carrito/confirmar", "POST"],
    ["/deseos/" + seller, "PUT"],
    ["/solicitudes-apartado", "POST"],
    ["/perfil-vendedor/me", "PUT"],
    ["/pedidos", "POST"],
    ["/reservas/" + seller + "/comprobantes", "POST"],
  ])
    assert.equal(
      (
        await fetch(base + ruta, {
          method,
          headers: { "Content-Type": "application/json" },
          body: method === "GET" ? undefined : "{}",
        })
      ).status,
      401,
      ruta,
    );
});

test("Retorno OAuth admite catálogo, producto, deseo y compras; rechaza redirecciones externas y parámetros extra", () => {
  const { validReturn } = require("../src/services/tiktokOAuthFlow");
  for (const tail of [
    "",
    "?producto=" + seller,
    "?deseo=" + seller,
    "?compras=1",
  ])
    assert.equal(
      validReturn("/catalogo/" + seller + tail),
      "/catalogo/" + seller + tail,
    );
  for (const value of [
    "https://evil.test",
    "//evil.test",
    "/catalogo/" + seller + "?compras=1&next=https://evil.test",
    "/catalogo/" + seller + "#evil",
    "%2Fcatalogo%2F" + seller,
    "/admin/usuarios",
  ])
    assert.equal(validReturn(value), "");
});
