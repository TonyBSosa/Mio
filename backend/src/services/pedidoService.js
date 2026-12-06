const mongoose = require("mongoose");

const pedidoRepository = require("../repositories/pedidoRepository");
const expiracion = require('./expiracionReservasService');
const { validarPlanEntrega } = require('./entregaPolicy');

const ESTADOS_PAGO = ["pendiente", "pagado"];
const ESTADOS_ENTREGA = ["pendiente", "entregado"];

const crearError = (status, mensaje) => {
  const error = new Error(mensaje);
  error.status = status;
  error.mensaje = mensaje;
  return error;
};

const validarIdPedido = (id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw crearError(400, "ID de pedido invalido");
  }
};

const validarIdCliente = (clienteId) => {
  if (!mongoose.Types.ObjectId.isValid(clienteId)) {
    throw crearError(400, "ID de cliente invalido");
  }
};

const validarIdLive = (liveId) => {
  if (!mongoose.Types.ObjectId.isValid(liveId)) {
    throw crearError(400, "ID de Live invalido");
  }
};

const numeroValido = (valor, minimo) => {
  if (valor === undefined || valor === null || valor === "") {
    return false;
  }

  const numero = Number(valor);

  return Number.isFinite(numero) && numero >= minimo;
};

const validarEstadoPago = (estadoPago) => {
  if (!ESTADOS_PAGO.includes(estadoPago)) {
    throw crearError(400, "Estado de pago invalido");
  }
};

const validarEstadoEntrega = (estadoEntrega) => {
  if (!ESTADOS_ENTREGA.includes(estadoEntrega)) {
    throw crearError(400, "Estado de entrega invalido");
  }
};

const validarClienteYLive = async (
  clienteId,
  liveId,
  vendedorId,
  requerirLiveActivo = false,
  session
) => {
  validarIdCliente(clienteId);
  if (liveId) validarIdLive(liveId);

  const cliente = await pedidoRepository.buscarClientePorIdYVendedor(
    clienteId,
    vendedorId, session
  );

  if (!cliente) {
    throw crearError(404, "Cliente no encontrado");
  }

  if (!liveId) return;

  const live = await pedidoRepository.buscarLivePorIdYVendedor(
    liveId,
    vendedorId, session
  );

  if (!live) {
    throw crearError(404, "Live no encontrado");
  }

  if (requerirLiveActivo && live.estado !== "activo") {
    throw crearError(400, "Solo se pueden registrar pedidos en un Live activo.");
  }
};

const crearPedido = async (data, vendedorId) => {
  if (data.estadoEntrega === 'entregado') {
    throw crearError(400, 'Registrá el pedido y programá su entrega antes de marcarlo entregado');
  }
  const {
    clienteId,
    liveId,
    producto,
    cantidad,
    precio,
    estadoPago,
    estadoEntrega,
    observaciones
  } = data;

  if (!clienteId) {
    throw crearError(400, "El clienteId es obligatorio");
  }

  const productoNombre = typeof producto === "string" ? producto.trim() : "";

  if (!productoNombre && !data.productoId) {
    throw crearError(400, "El producto es obligatorio");
  }

  if (!numeroValido(precio, 0)) {
    throw crearError(400, "El precio es obligatorio y debe ser mayor o igual a 0");
  }

  if (cantidad !== undefined && !numeroValido(cantidad, 1)) {
    throw crearError(400, "La cantidad debe ser mayor o igual a 1");
  }

  if (estadoPago !== undefined) {
    validarEstadoPago(estadoPago);
  }

  if (estadoEntrega !== undefined) {
    validarEstadoEntrega(estadoEntrega);
  }

  if (data.productoId && mongoose.Types.ObjectId.isValid(data.productoId)) {
    await expiracion.procesar({ productoId: data.productoId, vendedorId });
  }

  const pedidoId = new mongoose.Types.ObjectId();
  return pedidoRepository.transaccion(async session => {
  await validarClienteYLive(clienteId, liveId, vendedorId, true, session);
  let pieza;
  if (data.productoId) {
    if (!mongoose.Types.ObjectId.isValid(data.productoId)) {
      throw crearError(400, "ID de producto invalido");
    }
    pieza = await pedidoRepository.buscarProductoPorIdYVendedor(data.productoId, vendedorId, session);
    if (!pieza) throw crearError(404, "Producto no encontrado");
    if (pieza.estado !== "activo" || pieza.reservaSolicitudId || pieza.asignacionPedidoId) throw crearError(409, "La pieza no esta disponible");
    if (cantidad !== undefined && Number(cantidad) !== 1) {
      throw crearError(400, "Una pieza unica debe tener cantidad 1");
    }

    const piezaApartada = await pedidoRepository.apartarProductoPorIdYVendedor(
      pieza._id || data.productoId,
      vendedorId, session, pedidoId
    );

    if (!piezaApartada) {
      throw crearError(409, "La pieza no esta disponible");
    }
  }

  return await pedidoRepository.crearPedido({
      _id: pedidoId,
      clienteId,
      liveId: liveId || undefined,
      productoId: pieza?._id,
      vendedorId,
      producto: pieza ? pieza.nombre : productoNombre,
      cantidad: pieza ? 1 : cantidad,
      precio,
      estadoPago,
      estadoEntrega,
      observaciones
    }, session);
  });
};

const listarPedidos = (vendedorId) => {
  return pedidoRepository.listarPorVendedor(vendedorId);
};

const obtenerPedidoPorId = async (id, vendedorId) => {
  validarIdPedido(id);

  const pedido = await pedidoRepository.buscarPorIdYVendedor(id, vendedorId);

  if (!pedido) {
    throw crearError(404, "Pedido no encontrado");
  }

  return pedido;
};

const actualizarPedido = async (id, data, vendedorId) => {
  validarIdPedido(id);

  const {
    clienteId,
    liveId,
    producto,
    cantidad,
    precio,
    estadoPago,
    estadoEntrega,
    observaciones
  } = data;

  if (precio !== undefined && !numeroValido(precio, 0)) {
    throw crearError(400, "El precio debe ser mayor o igual a 0");
  }

  if (cantidad !== undefined && !numeroValido(cantidad, 1)) {
    throw crearError(400, "La cantidad debe ser mayor o igual a 1");
  }

  if (estadoPago !== undefined) {
    validarEstadoPago(estadoPago);
  }

  if (estadoEntrega !== undefined) {
    validarEstadoEntrega(estadoEntrega);
  }

  const pedidoActual = await pedidoRepository.buscarPorIdYVendedor(
    id,
    vendedorId
  );

  if (!pedidoActual) {
    throw crearError(404, "Pedido no encontrado");
  }
  if (estadoEntrega === 'entregado' && pedidoActual.estadoEntrega !== 'entregado') {
    validarPlanEntrega(pedidoActual.planEntrega, { exigirCompleto: true });
  }
  if (pedidoActual.reservaSolicitudId && ['clienteId', 'liveId', 'producto', 'cantidad', 'precio', 'estadoPago'].some(campo => data[campo] !== undefined)) {
    throw crearError(409, 'El pago aprobado por comprobante y sus importes no se pueden modificar desde pedidos');
  }

  if (data.productoId && String(data.productoId) !== String(pedidoActual.productoId || "")) {
    throw crearError(400, "No se puede cambiar la pieza de un pedido existente");
  }
  if (pedidoActual.productoId) {
    if ((producto !== undefined && producto !== pedidoActual.producto) ||
        (cantidad !== undefined && Number(cantidad) !== 1)) {
      throw crearError(400, "La pieza y su cantidad no se pueden cambiar");
    }
  } else if (producto !== undefined && !String(producto).trim()) {
    throw crearError(400, "El producto es obligatorio");
  }

  const clienteIdFinal =
    clienteId !== undefined ? clienteId : pedidoActual.clienteId;
  const liveIdFinal = liveId !== undefined ? liveId : pedidoActual.liveId;

  await validarClienteYLive(clienteIdFinal, liveIdFinal, vendedorId);

  const datosActualizar = {};

  if (clienteId !== undefined) datosActualizar.clienteId = clienteId;
  if (liveId !== undefined) datosActualizar.liveId = liveId || null;
  if (producto !== undefined) datosActualizar.producto = String(producto).trim();
  if (cantidad !== undefined) datosActualizar.cantidad = cantidad;
  if (precio !== undefined) datosActualizar.precio = precio;
  if (estadoPago !== undefined) datosActualizar.estadoPago = estadoPago;
  if (estadoEntrega !== undefined) datosActualizar.estadoEntrega = estadoEntrega;
  if (observaciones !== undefined) datosActualizar.observaciones = observaciones;

  const pedido = await pedidoRepository.actualizarPorIdYVendedor(
    id,
    vendedorId,
    datosActualizar
  );

  if (!pedido) {
    throw crearError(404, "Pedido no encontrado");
  }

  return pedido;
};

const actualizarPagoPedido = async (id, estadoPago, vendedorId) => {
  validarIdPedido(id);

  if (!estadoPago) {
    throw crearError(400, "El estadoPago es obligatorio");
  }

  validarEstadoPago(estadoPago);
  const actual = await pedidoRepository.buscarPorIdYVendedor(id, vendedorId);
  if (actual?.reservaSolicitudId) {
    if (estadoPago !== 'pagado') throw crearError(409, 'No se puede revertir un pago aprobado por comprobante');
    return actual;
  }

  const pedido = await pedidoRepository.actualizarPorIdYVendedor(
    id,
    vendedorId,
    { estadoPago }
  );

  if (!pedido) {
    throw crearError(404, "Pedido no encontrado");
  }

  return pedido;
};

const actualizarEntregaPedido = async (id, estadoEntrega, vendedorId, planEntrega, opciones = {}) => {
  validarIdPedido(id);
  const { notificadoCliente } = opciones || {};
  if (estadoEntrega === undefined && planEntrega === undefined && !notificadoCliente) {
    throw crearError(400, 'Indicá el estado o la programación de entrega');
  }
  if (estadoEntrega !== undefined) validarEstadoEntrega(estadoEntrega);
  const actual = await obtenerPedidoPorId(id, vendedorId);
  const cambios = {};
  if (planEntrega !== undefined) {
    if (actual.estadoEntrega === 'entregado') {
      throw crearError(409, 'Volvé a pendiente antes de reprogramar una entrega realizada');
    }
    cambios.planEntrega = validarPlanEntrega(planEntrega);
  }
  if (notificadoCliente) {
    if (actual.estadoEntrega === 'entregado') {
      throw crearError(409, 'El pedido ya fue entregado');
    }
    if (!actual.clienteId) {
      throw crearError(400, 'El pedido debe tener un cliente asociado para notificar la entrega');
    }
    const basePlan = cambios.planEntrega || (actual.planEntrega?.toObject ? actual.planEntrega.toObject() : actual.planEntrega);
    const planValidado = validarPlanEntrega(basePlan, { exigirCompleto: true });
    cambios.planEntrega = {
      ...planValidado,
      notificadoEn: new Date().toISOString()
    };
  }
  if (estadoEntrega === 'entregado') validarPlanEntrega(cambios.planEntrega || actual.planEntrega, { exigirCompleto: true });
  if (estadoEntrega !== undefined) cambios.estadoEntrega = estadoEntrega;
  const pedido = await pedidoRepository.actualizarPorIdYVendedor(
    id,
    vendedorId,
    cambios
  );

  if (!pedido) {
    throw crearError(404, "Pedido no encontrado");
  }

  return pedido;
};

const programarEntregaLote = async (pedidoIds, planEntrega, vendedorId, opciones = {}) => {
  if (!Array.isArray(pedidoIds) || pedidoIds.length === 0 || pedidoIds.length > 100) {
    throw crearError(400, 'Seleccioná entre 1 y 100 pedidos para gestionar la entrega');
  }
  const { estadoEntrega, notificadoCliente, notificarPedidoIds } = opciones || {};
  if (planEntrega === undefined && estadoEntrega === undefined && !notificadoCliente) {
    throw crearError(400, 'Indicá el estado o la programación de entrega para el lote');
  }
  if (estadoEntrega !== undefined) validarEstadoEntrega(estadoEntrega);
  const idsUnicos = [...new Set(pedidoIds.map(id => String(id || '').trim()))];
  for (const id of idsUnicos) {
    validarIdPedido(id);
  }
  const planValidado = planEntrega !== undefined ? validarPlanEntrega(planEntrega) : undefined;
  const setNotificar = Array.isArray(notificarPedidoIds)
    ? new Set(notificarPedidoIds.map(id => String(id || '').trim()))
    : null;

  const actualizados = [];
  for (const id of idsUnicos) {
    const debeNotificar = setNotificar ? setNotificar.has(id) : Boolean(notificadoCliente);
    const actualizado = await actualizarEntregaPedido(
      id,
      estadoEntrega,
      vendedorId,
      planValidado,
      debeNotificar ? { notificadoCliente: true } : undefined
    );
    actualizados.push(actualizado);
  }
  return actualizados;
};

const eliminarPedido = async (id, vendedorId) => {
  validarIdPedido(id);

  return pedidoRepository.transaccion(async session => {
  const pedido = await pedidoRepository.eliminarPorIdYVendedor(id, vendedorId, session);

  if (!pedido) {
    throw crearError(404, "Pedido no encontrado");
  }

  if (pedido.productoId) {
    const liberado = await pedidoRepository.liberarProductoPorIdYVendedor(
      pedido.productoId,
      vendedorId, session, pedido._id
    );
    if (!liberado) throw crearError(409, "No se pudo liberar la pieza del pedido");
  }

  return {
    mensaje: "Pedido cancelado correctamente"
  };
  });
};

module.exports = {
  crearPedido,
  listarPedidos,
  obtenerPedidoPorId,
  actualizarPedido,
  actualizarPagoPedido,
  actualizarEntregaPedido,
  programarEntregaLote,
  eliminarPedido
};
