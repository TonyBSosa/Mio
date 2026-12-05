const { test } = require("node:test");
const assert = require("node:assert/strict");
const repo = require("../src/repositories/perfilVendedorRepository"),
  service = require("../src/services/perfilVendedorService");
test("preferencias de vitrina: tipos estrictos y actualización solo del vendedor", async (t) => {
  let recibido;
  t.mock.method(repo, "actualizarPorVendedor", async (id, data) => {
    assert.equal(id, "tienda");
    recibido = data;
    return data;
  });
  await service.guardarMiPerfil("tienda", {
    nombrePublico: "Tienda",
    mostrarPrecios: false,
    mostrarWhatsApp: false,
  });
  assert.equal(recibido.mostrarPrecios, false);
  assert.equal(recibido.mostrarWhatsApp, false);
  for (const campo of ["mostrarPrecios", "mostrarWhatsApp"])
    assert.throws(
      () => service.guardarMiPerfil("tienda", { [campo]: "false" }),
      { status: 400 },
    );
  await service.guardarMiPerfil("tienda", { nombrePublico: "Nombre" });
  assert.equal(Object.hasOwn(recibido, "mostrarPrecios"), false);
  assert.equal(Object.hasOwn(recibido, "mostrarWhatsApp"), false);
});
