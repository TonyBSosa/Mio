const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const liveService = require('../src/services/liveService');
const liveRepository = require('../src/repositories/liveRepository');
const PerfilVendedor = require('../src/models/perfilVendedor');
const Producto = require('../src/models/productos');

test('TK-03: crearLive aplica automatica y precarga elegibles a vendedor nuevo sin pisar preferencias existentes', async () => {
  const vendedorId = new mongoose.Types.ObjectId();
  const prevState = mongoose.connection.readyState;
  const origFindOneAndUpdate = PerfilVendedor.findOneAndUpdate;
  const origProdFind = Producto.find;
  const origCrearLive = liveRepository.crearLive;
  const origBuscarActivo = liveRepository.buscarActivoPorVendedor;

  const prodIds = [new mongoose.Types.ObjectId(), new mongoose.Types.ObjectId()];
  let capturedLivePayload = null;
  let capturedUpsert = null;

  try {
    Object.defineProperty(mongoose.connection, 'readyState', { configurable: true, value: 1 });
    liveRepository.buscarActivoPorVendedor = async () => null;
    liveRepository.crearLive = async (payload) => {
      capturedLivePayload = payload;
      return { _id: new mongoose.Types.ObjectId(), ...payload };
    };
    PerfilVendedor.findOneAndUpdate = (_q, update) => {
      capturedUpsert = update;
      return {
        lean: async () => ({
          vendedorId,
          aceptacionLive: 'automatica',
          catalogoScopeLive: 'todos',
          codigoSoloLive: false,
          categoriasLive: []
        })
      };
    };
    Producto.find = (filtro) => {
      assert.equal(filtro.estado, 'activo');
      assert.equal(filtro.reservaSolicitudId, null);
      assert.equal(filtro.asignacionPedidoId, null);
      return {
        select: () => ({
          sort: () => ({
            limit: (n) => {
              assert.equal(n, 100);
              return { lean: async () => prodIds.map((_id) => ({ _id })) };
            }
          })
        })
      };
    };

    await liveService.crearLive({ nombre: 'Live Demo', estado: 'activo' }, vendedorId);

    assert.equal(capturedUpsert.$setOnInsert.aceptacionLive, 'automatica');
    assert.equal(capturedUpsert.$setOnInsert.catalogoScopeLive, 'todos');
    assert.equal(capturedLivePayload.cabina.captura, true);
    assert.equal(capturedLivePayload.cabina.codigoSolo, false);
    assert.deepEqual(capturedLivePayload.cabina.productosIds, prodIds);

    // Ahora simulamos vendedor con preferencia guardada por categorias y codigoSoloLive=true
    let lastFilter = null;
    PerfilVendedor.findOneAndUpdate = () => ({
      lean: async () => ({
        vendedorId,
        aceptacionLive: 'manual',
        catalogoScopeLive: 'categorias',
        codigoSoloLive: true,
        categoriasLive: ['Blusas']
      })
    });
    Producto.find = (filtro) => {
      lastFilter = filtro;
      return {
        select: () => ({
          sort: () => ({
            limit: () => ({ lean: async () => [{ _id: prodIds[0] }] })
          })
        })
      };
    };

    await liveService.crearLive({ nombre: 'Live Categorias' }, vendedorId);
    assert.deepEqual(lastFilter.categoria, { $in: ['Blusas'] });
    assert.equal(capturedLivePayload.cabina.codigoSolo, true);
    assert.deepEqual(capturedLivePayload.cabina.productosIds, [prodIds[0]]);
  } finally {
    Object.defineProperty(mongoose.connection, 'readyState', { configurable: true, value: prevState });
    PerfilVendedor.findOneAndUpdate = origFindOneAndUpdate;
    Producto.find = origProdFind;
    liveRepository.crearLive = origCrearLive;
    liveRepository.buscarActivoPorVendedor = origBuscarActivo;
  }
});
