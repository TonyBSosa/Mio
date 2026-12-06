const mongoose = require("mongoose");
const Deseo = require("../models/deseo");
const Producto = require("../models/productos");
const User = require("../models/users");
let indices;
const asegurarIndices = () =>
  indices ||
  (indices = Deseo.createIndexes().catch((e) => {
    indices = null;
    throw e;
  }));
module.exports = {
  producto: (id) =>
    Producto.findOne({ _id: id, estado: { $ne: "inactivo" } }).lean(),
  tienda: (id) =>
    User.findOne({
      _id: id,
      estado: "activo",
      deletedAt: null,
      ...require("../services/accountRoles").roleFilter("vendedor"),
    }).select("emailVerificationRequired emailVerifiedAt").lean(),
  guardar: async (datos) => {
    await asegurarIndices();
    try {
      return await Deseo.findOneAndUpdate(
        { compradorId: datos.compradorId, productoId: datos.productoId },
        { $setOnInsert: datos },
        { upsert: true, returnDocument: "after", runValidators: true },
      );
    } catch (e) {
      if (e.code !== 11000) throw e;
      return Deseo.findOne({
        compradorId: datos.compradorId,
        productoId: datos.productoId,
      });
    }
  },
  quitar: (compradorId, productoId) =>
    Deseo.deleteOne({ compradorId, productoId }),
  propios: (compradorId, vendedorId) =>
    Deseo.find({ compradorId, vendedorId })
      .select("productoId -_id")
      .limit(2001)
      .lean(),
  perfil: async (compradorId, pagina) => {
    const filtro = { compradorId };
    const [filas, total] = await Promise.all([
      Deseo.find(filtro).sort({ createdAt: -1, _id: 1 }).skip((pagina - 1) * 10).limit(10)
        .populate({ path: 'productoId', select: 'nombre codigo estado vendedorId', transform: (doc, id) => doc || { _id: id, estado: 'inactivo' } })
        .populate('vendedorId', 'nombre estado deletedAt').lean(),
      Deseo.countDocuments(filtro),
    ]);
    return { filas, total, pagina };
  },
  vendedor: async (vendedorId, pagina) => {
    const result = await Deseo.aggregate([
      {
        $match: { vendedorId: new mongoose.Types.ObjectId(String(vendedorId)) },
      },
      {
        $group: {
          _id: "$productoId",
          personas: { $sum: 1 },
          compradores: { $addToSet: "$compradorId" },
          actualizadoEn: { $max: "$updatedAt" },
        },
      },
      {
        $lookup: {
          from: "productos",
          localField: "_id",
          foreignField: "_id",
          as: "producto",
        },
      },
      { $unwind: "$producto" },
      {
        $match: {
          "producto.vendedorId": new mongoose.Types.ObjectId(
            String(vendedorId),
          ),
        },
      },
      { $sort: { personas: -1, actualizadoEn: -1, _id: 1 } },
      {
        $facet: {
          articulos: [
            { $skip: (pagina - 1) * 10 },
            { $limit: 10 },
            { $lookup: {
              from: 'usuarios', let: { ids: '$compradores' },
              pipeline: [
                { $match: { $expr: { $in: ['$_id', '$$ids'] }, deletedAt: null } },
                { $sort: { nombre: 1, _id: 1 } }, { $limit: 50 },
                { $project: { _id: 0, nombre: 1 } },
              ], as: 'nombresCompradores',
            } },
            {
              $project: {
                _id: 1,
                personas: 1,
                compradores: "$nombresCompradores.nombre",
                actualizadoEn: 1,
                nombre: "$producto.nombre",
                codigo: "$producto.codigo",
                foto: "$producto.foto",
              },
            },
          ],
          total: [{ $count: "valor" }],
        },
      },
    ]).option({ maxTimeMS: 5000 });
    return {
      articulos: result[0]?.articulos || [],
      total: result[0]?.total?.[0]?.valor || 0,
      pagina,
    };
  },
};
