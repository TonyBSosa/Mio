const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { local, root, load, databaseConnection } = require("./config.cjs");
(async () => {
  const config = load(),
    health = await fetch("http://127.0.0.1:3007/__dev/health").then((r) =>
      r.json(),
    );
  assert.equal(health.instanceId, config.instanceId);
  const c = await databaseConnection();
  await c.close();
  const access = JSON.parse(
      fs.readFileSync(path.join(local, "dev-access.json"), "utf8"),
    ),
    checks = [];
  const call = async (url, { token, method = "GET", body } = {}) => {
    const r = await fetch("http://127.0.0.1:3007/api" + url, {
      method,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    let data;
    try {
      data = await r.json();
    } catch {}
    return { status: r.status, data };
  };
  const openedTokens = [];
  const login = async (key) => {
    const a = access.accounts.find((a) => a.key === key),
      r = await call("/auth/login", {
        method: "POST",
        body: { email: a.email, password: a.password },
      });
    assert.equal(r.status, 200);
    assert.ok(r.data.token);
    openedTokens.push(r.data.token);
    return r.data.token;
  };
  let request, order, seller, buyer;
  try {
  seller = await login("sellerA");
  const otherSeller = await login("sellerB");
  buyer = await login("buyerA");
  const otherBuyer = await login("buyerB");
  checks.push("conventional_login_4_accounts");
  const products = (await call("/productos", { token: seller })).data,
    clients = (await call("/clientes", { token: seller })).data,
    live = (await call("/lives/activo/actual", { token: seller })).data;
  assert.ok(products.length >= 3 && clients.length && live?.estado === "activo", 'Prepará los fixtures y un LIVE activo propio antes del smoke');
  checks.push("cabina_products_clients_active_live");
  const piece = products.find((p) => p.codigo === "VT002"),
    manual = products.find((p) => p.codigo === "PN003");
    const r = await call("/solicitudes-apartado", {
      method: "POST",
      token: buyer,
      body: { productoId: piece._id },
    });
    assert.equal(r.status, 201);
    request = r.data._id;
    assert.equal(
      (
        await call(`/solicitudes-apartado/${request}/confirmar`, {
          method: "PATCH",
          token: otherSeller,
          body: {},
        })
      ).status,
      404,
    );
    const confirmed = await call(`/solicitudes-apartado/${request}/confirmar`, {
      method: "PATCH",
      token: seller,
      body: {},
    });
    assert.equal(confirmed.status, 200);
    assert.equal(confirmed.data.estado, "confirmada");
    assert.ok(confirmed.data.venceEn);
    checks.push("existing_transactional_reservation");
    assert.equal(
      (await call(`/solicitudes-apartado/${request}`, { token: otherBuyer }))
        .status,
      404,
    );
    checks.push("buyer_seller_isolation");
    const m = await call("/pedidos", {
      method: "POST",
      token: seller,
      body: {
        clienteId: clients[0]._id,
        liveId: live._id,
        productoId: manual._id,
        cantidad: 1,
        precio: 450,
      },
    });
    assert.equal(m.status, 201);
    order = m.data._id;
    checks.push("manual_order_existing_service");
    const conflict = await call("/pedidos", {
      method: "POST",
      token: seller,
      body: {
        clienteId: clients[0]._id,
        liveId: live._id,
        productoId: piece._id,
        cantidad: 1,
        precio: 650,
      },
    });
    assert.equal(conflict.status, 409);
    checks.push("inventory_single_piece_no_double_sale");
    const catalog = await call(
      `/public/catalogo/${access.accounts.find((a) => a.key === "sellerA").id}`,
    );
    assert.equal(catalog.status, 200);
    const card = catalog.data.productos.find((p) => p._id === piece._id);
    assert.ok(card);
    assert.equal(card.disponible, false);
    assert.equal(card.disponibilidad, 'reservada');
    assert.equal(card.permiteSolicitud, false);
    assert.equal(card.reservaSolicitudId, undefined);
    assert.equal(card.compradorId, undefined);
    checks.push("public_catalog_marks_reserved_piece_unavailable");
    assert.equal((await call("/pedidos")).status, 401);
    checks.push("unauthorized_rejected");
    if (process.argv.includes('--increment=7.3')) {
      assert.equal((await call('/carrito', { token: buyer })).status, 503);
      checks.push('new_cart_disabled_in_shared_dev');
    }
  } finally {
    if (request)
      await call(`/solicitudes-apartado/${request}/cancelar`, {
        method: "PATCH",
        token: buyer,
        body: {},
      });
    if (order)
      await call(`/pedidos/${order}`, { method: "DELETE", token: seller });
    for (const token of openedTokens)
      await call("/auth/logout", { method: "POST", token, body: {} });
  }
  const report = {
    measuredAt: new Date().toISOString(),
    environment: "MIO-DEV-7.0",
    mongodb: "REAL_LOCAL_REPLICA_SET",
    smtp: "SIMULATED",
    storage: "SIMULATED",
    tiktok: "DISABLED",
    checks,
    passed: checks.length,
    failed: 0,
  };
  fs.mkdirSync(path.join(root, "docs/integracion"), { recursive: true });
  fs.writeFileSync(
    path.join(root, process.argv.includes('--increment=7.4') ? 'docs/integracion/smoke-regression-7.4.json'
      : process.argv.includes('--increment=7.3') ? 'docs/integracion/smoke-7.3.json'
      : process.argv.includes('--increment=7.2') ? 'docs/integracion/smoke-7.2.json'
      : process.argv.includes('--increment=7.1') ? 'docs/integracion/smoke-7.1.json' : 'docs/integracion/smoke.json'),
    JSON.stringify(report, null, 2) + "\n",
  );
  console.log(JSON.stringify(report));
})().catch((e) => {
  console.error("Smoke DEV falló:", e.message);
  process.exitCode = 1;
});
