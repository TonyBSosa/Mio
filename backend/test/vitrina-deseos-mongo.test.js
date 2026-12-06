const { test } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const Producto = require("../src/models/productos"),
  Pedido = require("../src/models/pedidos"),
  Perfil = require("../src/models/perfilVendedor"),
  User = require("../src/models/users"),
  Deseo = require("../src/models/deseo");
const catalogo = require("../src/services/catalogoPublicoService"),
  deseos = require("../src/services/deseoService");
const uri = process.env.MIO_MONGO_PRUEBAS_URI;
test(
  "Mongo: vitrina reservada/vendida, privacidad de preferencias y deseos aislados",
  { skip: !uri },
  async (t) => {
    assert.match(
      uri,
      /^mongodb:\/\/127\.0\.0\.1:27182\/mio_pruebas_[a-z0-9_]+\?replicaSet=mioPruebas$/,
    );
    await mongoose.connect(
      uri.replace("?replicaSet", "_vitrina_deseos?replicaSet"),
    );
    t.after(async () => {
      assert.match(mongoose.connection.name, /^mio_pruebas_.*_vitrina_deseos$/);
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    });
    for (const m of [Producto, Pedido, Perfil, User, Deseo]) await m.init();
    const vendedor = new mongoose.Types.ObjectId(),
      otro = new mongoose.Types.ObjectId(),
      comprador = new mongoose.Types.ObjectId(),
      comprador2 = new mongoose.Types.ObjectId();
    await User.collection.insertMany([
      { _id: comprador, nombre: 'Comprador Uno', email: 'privado@example.test', rol: 'cliente', estado: 'activo' },
      { _id: comprador2, nombre: 'Comprador Dos', rol: 'cliente', estado: 'activo' },
      {
        _id: vendedor,
        nombre: "Tienda",
        rol: "vendedor",
        estado: "activo",
        emailVerifiedAt: new Date(),
      },
      {
        _id: otro,
        nombre: "Otra",
        rol: "vendedor",
        estado: "activo",
        emailVerifiedAt: new Date(),
      },
    ]);
    await Perfil.create({
      vendedorId: vendedor,
      nombrePublico: "Tienda",
      whatsapp: "+50499887766",
      mostrarPrecios: true,
    });
    const p = await Producto.create({
      vendedorId: vendedor,
      nombre: "Camisa",
      codigo: "CAM-01",
      precio: 850,
    });
    const p2 = await Producto.create({
      vendedorId: otro,
      nombre: "Otra",
      codigo: "OTRA-01",
      precio: 100,
    });
    const pedidoId = new mongoose.Types.ObjectId();
    await Pedido.collection.insertOne({
      _id: pedidoId,
      productoId: p._id,
      vendedorId: vendedor,
      estadoPago: "pendiente",
      canceladoEn: null,
    });
    let dto = await catalogo.obtenerCatalogo(String(vendedor));
    let card = dto.productos.find((a) => String(a._id) === String(p._id));
    assert.equal(card.disponible, false);
    assert.equal(card.disponibilidad, "asignada_pedido");
    assert.equal(card.permiteSolicitud, false);
    const u = { _id: comprador, rol: "cliente" },
      u2 = { _id: comprador2, rol: "cliente" };
    await Promise.all([
      deseos.guardar(u, String(p._id)),
      deseos.guardar(u, String(p._id)),
    ]);
    assert.equal(
      await Deseo.countDocuments({ compradorId: comprador, productoId: p._id }),
      1,
    );
    await require('../src/services/authService').guardarTelefono({ telefono: '+504 9999 8888' }, u);
    const propio = await User.findById(comprador).lean();
    assert.equal(propio.telefono, '+50499998888');
    assert.equal(propio.rol, 'cliente');
    assert.equal((await User.findById(comprador2).lean()).telefono, undefined);
    const Solicitud = require('../src/models/solicitudApartado');
    await Solicitud.create({ compradorId: comprador, vendedorId: vendedor, productoId: p._id,
      compradorNombre: 'Comprador Uno', productoNombre: 'Camisa', tiendaNombre: 'Tienda',
      compradorTelefono: '+50499998888', telefonoCompartidoEn: new Date(), estado: 'pendiente' });
    assert.equal((await Solicitud.findOne({ compradorId: comprador }).lean()).compradorTelefono, undefined);
    const reservas = require('../src/repositories/solicitudApartadoRepository');
    assert.equal((await reservas.listar({ vendedorId: vendedor }))[0].compradorTelefono, '+50499998888');
    assert.equal((await reservas.listar({ vendedorId: otro })).length, 0);
    await require('../src/services/authService').guardarTelefono({ telefono: '' }, u);
    assert.equal((await reservas.listar({ vendedorId: vendedor }))[0].compradorTelefono, '+50499998888');
    await deseos.guardar(u, String(p2._id));
    assert.deepEqual((await deseos.listar(u, String(vendedor))).productoIds, [
      String(p._id),
    ]);
    assert.deepEqual(
      (await deseos.listar(u2, String(vendedor))).productoIds,
      [],
    );
    let resumen = await deseos.vendedor({ _id: vendedor, rol: "vendedor" });
    assert.equal(resumen.total, 1);
    assert.equal(resumen.articulos[0].personas, 1);
    assert.equal(resumen.articulos[0].compradorId, undefined);
    assert.equal(resumen.articulos[0].nombre, "Camisa");
    assert.deepEqual(resumen.articulos[0].compradores, ['Comprador Uno']);
    assert.equal(JSON.stringify(resumen).includes('privado@example.test'), false);
    const lista = await deseos.perfil(u);
    assert.equal(lista.total, 2);
    assert.deepEqual(new Set(lista.articulos.map(a => a.nombre)), new Set(['Camisa', 'Otra']));
    assert.equal((await deseos.perfil(u2)).total, 0);
    assert.equal((await deseos.perfil(u, 2)).articulos.length, 0);
    await assert.rejects(deseos.perfil(u, 0), { status: 400 });
    await assert.rejects(deseos.perfil({ _id: vendedor, rol: 'vendedor' }), { status: 403 });
    await Producto.updateOne({ _id: p2._id }, { $set: { estado: 'inactivo' } });
    const oculta = (await deseos.perfil(u)).articulos.find(a => a.productoId === String(p2._id));
    assert.equal(oculta.nombre, 'Artículo no disponible');
    assert.equal(oculta.codigo, undefined);
    assert.equal(oculta.vendedorId, undefined);
    await deseos.quitar(u2, String(p._id));
    assert.equal(await Deseo.countDocuments({ productoId: p._id }), 1);
    await assert.rejects(
      deseos.guardar({ _id: vendedor, rol: "vendedor" }, String(p._id)),
      { status: 403 },
    );
    await Pedido.updateOne(
      { _id: pedidoId },
      { $set: { estadoPago: "pagado" } },
    );
    dto = await catalogo.obtenerCatalogo(String(vendedor));
    card = dto.productos.find((a) => String(a._id) === String(p._id));
    assert.equal(card.disponibilidad, "vendida");
    assert.equal(card.permiteSolicitud, false);
    await Perfil.updateOne(
      { vendedorId: vendedor },
      { $set: { mostrarPrecios: false, mostrarWhatsApp: false } },
    );
    dto = await catalogo.obtenerCatalogo(String(vendedor));
    assert.equal(dto.perfil.whatsapp, "");
    assert.equal(dto.perfil.mostrarPrecios, false);
    assert.ok(dto.productos.every((a) => a.precio === undefined));
    assert.equal(JSON.stringify(dto).includes("+50499887766"), false);
    await deseos.quitar(u, String(p._id));
    assert.equal(
      (await deseos.vendedor({ _id: vendedor, rol: "vendedor" })).total,
      0,
    );
    await Pedido.updateOne(
      { _id: pedidoId },
      { $set: { canceladoEn: new Date() } },
    );
    dto = await catalogo.obtenerCatalogo(String(vendedor));
    assert.equal(dto.productos[0].disponible, true);
  },
);
