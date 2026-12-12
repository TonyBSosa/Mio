const { presentarPedido } = require('../services/metricasPolicy');
const pedidoService = require("../services/pedidoService");

const obtenerVendedorId = (req) => req.usuario._id || req.usuario.id;

const responderError = (res, error, mensajeDefault) => {
  require('../services/operationalLog').capture(res, error);
  if (error.status) {
    return res.status(error.status).json({
      mensaje: error.mensaje
    });
  }

  return res.status(500).json({
    mensaje: mensajeDefault
  });
};

const crearPedido = async (req, res) => {
  try {
    const pedido = await pedidoService.crearPedido(
      req.body,
      obtenerVendedorId(req)
    );

    res.status(201).json(presentarPedido(pedido));
  } catch (error) {
    responderError(res, error, "Error al crear pedido");
  }
};

const obtenerPedidos = async (req, res) => {
  try {
    const pedidos = await pedidoService.listarPedidos(obtenerVendedorId(req));

    res.json(pedidos.map(presentarPedido));
  } catch (error) {
    responderError(res, error, "Error al obtener pedidos");
  }
};

const obtenerPedidoPorId = async (req, res) => {
  try {
    const pedido = await pedidoService.obtenerPedidoPorId(
      req.params.id,
      obtenerVendedorId(req)
    );

    res.json(presentarPedido(pedido));
  } catch (error) {
    responderError(res, error, "Error al obtener pedido");
  }
};

const actualizarPedido = async (req, res) => {
  try {
    const pedido = await pedidoService.actualizarPedido(
      req.params.id,
      req.body,
      obtenerVendedorId(req)
    );

    res.json(presentarPedido(pedido));
  } catch (error) {
    responderError(res, error, "Error al actualizar pedido");
  }
};

const actualizarPagoPedido = async (req, res) => {
  try {
    const { estadoPago } = req.body;
    const pedido = await pedidoService.actualizarPagoPedido(
      req.params.id,
      estadoPago,
      obtenerVendedorId(req)
    );

    res.json(presentarPedido(pedido));
  } catch (error) {
    responderError(res, error, "Error al actualizar pago del pedido");
  }
};

const actualizarEntregaPedido = async (req, res) => {
  try {
    const { estadoEntrega, planEntrega, notificadoCliente } = req.body;
    const pedido = await pedidoService.actualizarEntregaPedido(
      req.params.id,
      estadoEntrega,
      obtenerVendedorId(req),
      planEntrega,
      notificadoCliente ? { notificadoCliente: true } : undefined
    );

    res.json(presentarPedido(pedido));
  } catch (error) {
    responderError(res, error, "Error al actualizar entrega del pedido");
  }
};

const actualizarEntregaLote = async (req, res) => {
  try {
    const { pedidoIds, planEntrega, estadoEntrega, notificadoCliente, notificarPedidoIds } = req.body;
    const opciones = {};
    if (estadoEntrega !== undefined) opciones.estadoEntrega = estadoEntrega;
    if (notificadoCliente) opciones.notificadoCliente = true;
    if (Array.isArray(notificarPedidoIds)) opciones.notificarPedidoIds = notificarPedidoIds;

    const pedidos = await pedidoService.programarEntregaLote(
      pedidoIds,
      planEntrega,
      obtenerVendedorId(req),
      opciones
    );

    res.json(pedidos.map(presentarPedido));
  } catch (error) {
    responderError(res, error, "Error al gestionar entrega por lote");
  }
};

const eliminarPedido = async (req, res) => {
  try {
    const respuesta = await pedidoService.eliminarPedido(
      req.params.id,
      obtenerVendedorId(req)
    );

    res.json(respuesta);
  } catch (error) {
    responderError(res, error, "Error al eliminar pedido");
  }
};

module.exports = {
  crearPedido,
  obtenerPedidos,
  obtenerPedidoPorId,
  actualizarPedido,
  actualizarPagoPedido,
  actualizarEntregaPedido,
  actualizarEntregaLote,
  eliminarPedido
};
