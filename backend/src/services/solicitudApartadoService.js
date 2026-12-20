const mongoose = require('mongoose');
const repository = require('../repositories/solicitudApartadoRepository');
const policy = require('./reservasPruebaPolicy');
const commerce = require('./comercioPolicy');
const expiracion = require('./expiracionReservasService');
const reloj = require('./reloj');
const ownership = require('./buyerOwnershipService');

const presentar = solicitud => {
  const datos = solicitud?.toObject ? solicitud.toObject() : solicitud;
  if (!datos) return datos;
  const calculadoEn = reloj.ahora();
  const { commercialVersion, emisorId, emisorSubjectKey, origenEventKey, comentarioId, ...publicos } = datos;
  return { ...publicos, calculadoEn,
    tiempoRestanteSegundos: datos.estado === 'confirmada' && datos.venceEn
      ? Math.max(0, Math.ceil((new Date(datos.venceEn) - calculadoEn) / 1000)) : null,
  };
};

const error = (status, mensaje) => Object.assign(new Error(mensaje), { status });
const filtroPropio = async usuario => {
  if (usuario.rol === 'cliente') return ownership.filtroComprador(usuario._id);
  if (usuario.rol === 'vendedor') return { vendedorId: usuario._id };
  throw error(403, 'No tenés acceso a las solicitudes.');
};
const validarId = id => {
  if (typeof id !== 'string' || !/^[a-f\d]{24}$/i.test(id) || !mongoose.Types.ObjectId.isValid(id)) {
    throw error(400, 'Identificador inválido.');
  }
};

const crear = async (datos, usuario) => {
  if (usuario.rol !== 'cliente') throw error(403, 'Solo los compradores pueden solicitar apartados.');
  if (commerce.requested()) { await commerce.ready(); await commerce.localBuyer(usuario._id); }
  if (datos?.compartirTelefono !== undefined && typeof datos.compartirTelefono !== 'boolean') throw error(400, 'La autorización de teléfono debe ser un booleano.');
  if (datos?.compartirTelefono === true && !/^\+[1-9][0-9]{7,14}$/.test(usuario.telefono || '')) throw error(400, 'Guardá un teléfono válido en tu perfil antes de compartirlo.');
  const productoId = datos?.productoId;
  validarId(productoId);
  await expiracion.procesar({ productoId });
  const producto = await repository.buscarProducto(productoId);
  if (!producto) throw error(404, 'Producto no encontrado.');
  await require('../live/catalogPolicy').assertVitrina(producto);
  if (producto.estado !== 'activo' || producto.reservaSolicitudId) throw error(409, 'El producto ya no está disponible.');
  const vendedor = await repository.buscarVendedor(producto.vendedorId);
  if (!vendedor || vendedor.deletedAt || require('../config/verificacionConfig').pendienteNueva(vendedor)) throw error(404, 'La tienda ya no está disponible.');
  if (require('./verificacionPolicy').requiereVerificacion(vendedor)) {
    throw error(409, 'La tienda debe confirmar su correo antes de recibir nuevas solicitudes.');
  }
  const perfil = await repository.buscarPerfil(producto.vendedorId);
  try {
    const datosSolicitud = {
      compradorId: usuario._id,
      canalOrigen: 'vitrina',
      vendedorId: producto.vendedorId,
      productoId: producto._id,
      compradorNombre: usuario.nombre,
      ...(datos.compartirTelefono === true ? { compradorTelefono: usuario.telefono, telefonoCompartidoEn: reloj.ahora() } : {}),
      productoNombre: producto.nombre,
      productoCodigo: producto.codigo || '',
      tiendaNombre: perfil?.nombrePublico || vendedor.nombre,
      precioRegistrado: producto.precio,
      estado: 'pendiente',
      ...(commerce.enabled() ? { commercialVersion: commerce.VERSION, esPrueba: false } : {}),
    };
    const politica = require('../live/catalogPolicy');
    if (politica.enabled()) {
      await repository.asegurarIndices();
      return await repository.transaccion(async session => {
        await politica.assertVitrina(producto, session);
        return repository.crear(datosSolicitud, session);
      });
    }
    return await repository.crear(datosSolicitud);
  } catch (causa) {
    if (causa.code === 11000) throw error(409, 'Ya tenés una solicitud pendiente para este producto.');
    throw causa;
  }
};

const adjuntarEntregaPedidos = async lista => {
  if (!Array.isArray(lista) || !lista.length || typeof repository.buscarPedidosPorIds !== 'function') return lista;
  const ids = lista.map(s => s?.pedidoId).filter(Boolean);
  if (!ids.length) return lista;
  const pedidos = await repository.buscarPedidosPorIds(ids);
  if (!Array.isArray(pedidos) || !pedidos.length) return lista;
  const mapa = new Map(pedidos.map(p => [String(p._id), p]));
  return lista.map(s => {
    const p = s?.pedidoId ? mapa.get(String(s.pedidoId)) : null;
    if (!p) return s;
    const base = s?.toObject ? s.toObject() : s;
    return {
      ...base,
      estadoEntrega: p.estadoEntrega,
      ...(p.planEntrega ? { planEntrega: p.planEntrega } : {}),
    };
  });
};

const listar = async usuario => {
  const filtro = await filtroPropio(usuario);
  if (usuario.rol === 'cliente') await ownership.expirarPropias(usuario);
  else await expiracion.procesar(filtro);
  const solicitudes = await adjuntarEntregaPedidos(await repository.listar(filtro));
  return solicitudes.map(presentar);
};
const obtener = async (id, usuario) => {
  validarId(id);
  if (usuario.rol === 'cliente') await ownership.expirarPropias(usuario);
  else await expiracion.procesar(await filtroPropio(usuario));
  const solicitud = await repository.buscarPropia({ _id: id, ...await filtroPropio(usuario) });
  if (!solicitud) throw error(404, 'Solicitud no encontrada.');
  const [enriquecida] = await adjuntarEntregaPedidos([solicitud]);
  return presentar(enriquecida);
};

const configuracion = async usuario => {
  if (usuario.rol !== 'vendedor') throw error(403, 'Solo el vendedor puede configurar sus reservas.');
  const perfil = await repository.buscarConfiguracion(usuario._id);
  const permiso = commerce.enabled()
    ? (await commerce.ready(), { habilitada: true, motivo: 'Reservas comerciales convencionales habilitadas' })
    : await policy(usuario._id);
  return { plazoReservaDias: perfil?.plazoReservaDias || 3, confirmacionPruebaHabilitada: permiso.habilitada, motivo: permiso.motivo };
};
const guardarConfiguracion = async (datos, usuario) => {
  if (usuario.rol !== 'vendedor') throw error(403, 'Solo el vendedor puede configurar sus reservas.');
  if (![3, 7].includes(datos?.plazoReservaDias)) throw error(400, 'El plazo debe ser de 3 o 7 días.');
  await repository.guardarPlazo(usuario._id, datos.plazoReservaDias);
  return configuracion(usuario);
};
// Releer y decidir dentro de cada intento de la transacción: nunca usar el
// snapshot preliminar para autorizar una escritura después de un retry.
const confirmarReserva = async (filtro, plazoReservaDias, opciones = {}) => {
  if (!opciones.session) await repository.asegurarIndices();
  const ejecutar = async session => {
    const solicitud = await repository.buscarEnTransaccion(filtro, session);
    if (!solicitud || solicitud.estado !== 'pendiente') throw error(409, 'La solicitud ya no está pendiente.');
    const liveBeta=require('../config/liveObservationConfig');
    if (!(liveBeta.reservationsReady() && liveBeta.managed(solicitud))) await commerce.reservation(solicitud, session);
    if (await repository.tienePedido(solicitud.productoId, solicitud.vendedorId, session)) {
      throw error(409, 'La pieza ya está vinculada a un pedido.');
    }
    const producto = await repository.apartarProducto(solicitud, session);
    if (!producto) throw error(409, 'El producto ya no está disponible.');
    const confirmadoEn = reloj.ahora();
    const perfil = await require('../models/perfilVendedor').findOne({vendedorId:solicitud.vendedorId}).session(session).lean();
    const reclamacionHoras = perfil?.reclamacionHoras || 24;
    const venceEn = new Date(confirmadoEn.getTime() + plazoReservaDias * 86400000);
    const actualizada = await repository.guardarConfirmacion(filtro, {
      estado: 'confirmada', confirmadoEn, plazoReservaDias,
      venceEn, aceptacionModo: opciones.modo || 'manual', reclamacionHoras,
      reclamableHasta: new Date(Math.min(+venceEn, +confirmadoEn + reclamacionHoras * 3600000)),
      // La habilitación convencional no reclasifica reservas de origen LIVE.
      precioConfirmado: producto.precio, esPrueba: liveBeta.managed(solicitud) || !commerce.enabled(),
    }, session);
    if (!actualizada) throw error(409, 'La solicitud ya no está pendiente.');
    if (solicitud.emisorId) await require('../models/auditoriaComercial').create([{ tipo: 'reserva_aceptada',
      actorId: solicitud.vendedorId, vendedorId: solicitud.vendedorId, entidadId: solicitud._id,
      reservaIds: [solicitud._id], fecha: confirmadoEn }], { session });
    await require('./notificacionReservaService').registrar(actualizada, session);
    return actualizada;
  };
  return opciones.session ? ejecutar(opciones.session) : repository.transaccion(ejecutar);
};
const cancelarReservaConfirmada = (filtro, conservar = false) => repository.transaccion(async session => {
  const solicitud = await repository.buscarEnTransaccion(filtro, session);
  if (!solicitud || solicitud.estado !== 'confirmada' || solicitud.comprobanteRecibidoEn || solicitud.comprobanteActualId || solicitud.pedidoId) {
    throw error(409, 'El apartado cambió o tiene un comprobante. Actualizá la lista antes de cancelar.');
  }
  if (await repository.tienePedido(solicitud.productoId, solicitud.vendedorId, session) ||
      await repository.tieneComprobante(solicitud._id, session)) {
    throw error(409, 'No se puede cancelar un apartado con pago o comprobante recibido.');
  }
  if (!await repository.liberarProducto(solicitud, session)) {
    throw error(409, 'La pieza ya no mantiene este apartado. Consultá con la tienda.');
  }
  const eliminada = conservar ? await require('../models/solicitudApartado').findOneAndUpdate({...filtro,estado:'confirmada'},{$set:{estado:'cancelada',canceladoEn:reloj.ahora(),inventarioLiberado:true,motivoLiberacion:'vendedor'}},{session,returnDocument:'after'}) : await repository.eliminarConfirmada(filtro, session);
  if (!eliminada) throw error(409, 'El apartado cambió durante la cancelación.');
  if(conservar)await require('../models/auditoriaComercial').create([{tipo:'cancelacion_vendedor',actorId:solicitud.vendedorId,vendedorId:solicitud.vendedorId,entidadId:solicitud._id,reservaIds:[solicitud._id],fecha:reloj.ahora()}],{session});
  return eliminada;
});

const resolver = async (id, accion, usuario) => {
  if (usuario.rol !== 'vendedor') throw error(403, 'Solo el vendedor puede gestionar solicitudes.');
  validarId(id);
  const filtro = { _id: id, vendedorId: usuario._id };
  let solicitud = await repository.buscarPropia(filtro);
  if (!solicitud) throw error(404, 'Solicitud no encontrada.');
  if (solicitud.emisorId) {
    const flags = require('../config/experimentalFlags').experimentalFlags();
    const liveBeta=require('../config/liveObservationConfig');
    if (!(liveBeta.reservationsReady() && liveBeta.managed(solicitud)) && (!flags.LIVE_PURCHASE_DETECTION_ENABLED || flags.LIVE_CAPTURE_MODE !== 'simulated' || !policy.esEntornoPruebasAislado()))
      throw error(503, 'Solicitudes externas deshabilitadas');
  }
  await expiracion.procesar({ productoId: solicitud.productoId });
  solicitud = await repository.buscarPropia(filtro);
  if (!solicitud) throw error(404, 'Solicitud no encontrada.');
  if (solicitud.estado !== 'pendiente') throw error(409, 'La solicitud ya no está pendiente.');
  if (commerce.managed(solicitud)) await commerce.reservation(solicitud);
  if (accion === 'rechazar') {
    const conservar = solicitud.emisorId || commerce.managed(solicitud);
    const resultado = await (conservar ? repository.rechazarConHistorial(filtro) : repository.rechazar(filtro));
    if (!resultado) throw error(409, 'La solicitud ya no está pendiente.');
    const eliminada = resultado.toObject ? resultado.toObject() : resultado;
    return presentar({ ...eliminada, estado: 'rechazada', eliminada: !conservar });
  }
  if (accion !== 'confirmar') throw error(400, 'Acción no válida.');
  const liveBeta=require('../config/liveObservationConfig');
  const permiso = liveBeta.reservationsReady() && liveBeta.managed(solicitud) ? {habilitada:true} : commerce.enabled()
    ? (await commerce.ready(), { habilitada: true, motivo: 'Reservas comerciales convencionales habilitadas' })
    : await policy(usuario._id);
  if (!permiso.habilitada) throw error(503, permiso.motivo);
  const perfil = await repository.buscarConfiguracion(usuario._id);
  try { return presentar(await confirmarReserva(filtro, perfil?.plazoReservaDias || 3)); }
  catch (causa) {
    if (causa.code === 20 || causa.code === 303) throw error(503, 'Se necesitan transacciones para confirmar de forma segura.');
    throw causa;
  }
};

const cancelar = async (id, usuario) => {
  if (usuario.rol !== 'cliente') throw error(403, 'Solo el comprador puede cancelar su apartado.');
  validarId(id);
  const filtro = { _id: id, ...await ownership.filtroComprador(usuario._id) };
  const previa = await repository.buscarPropia(filtro);
  if (previa && (previa.emisorId || previa.confirmacionCompraId || commerce.managed(previa))) {
    await require('./carritoService').createCarritoService().cancelar({ vendedorId: String(previa.vendedorId), reservaIds: [id] }, usuario);
    return { _id: id, estado: 'cancelada', eliminada: false };
  }
  let eliminada = await repository.cancelarPendiente(filtro);
  if (!eliminada) {
    const actual = await repository.buscarPropia(filtro);
    if (!actual) throw error(404, 'Apartado no encontrado.');
    if (actual.estado !== 'confirmada' || actual.comprobanteRecibidoEn || actual.comprobanteActualId || actual.pedidoId) {
      throw error(409, 'Solo podés cancelar solicitudes pendientes o reservas sin comprobantes ni pagos.');
    }
    await commerce.reservation(actual);
    eliminada = await cancelarReservaConfirmada(filtro, commerce.enabled());
  }
  return { _id: eliminada._id, estado: 'cancelada', eliminada: true };
};

async function gestionarTradicional(id,datos,usuario){
 if(usuario?.rol!=='vendedor')throw error(403,'Solo vendedores');
 if(!policy.esEntornoPruebasAislado()||!require('../config/experimentalFlags').experimentalFlags().BUYER_CART_ENABLED)throw error(503,'Gestión tradicional DEV deshabilitada');
 validarId(id);
 if(!datos||Object.keys(datos).some(k=>!['accion','pagoRecibido'].includes(k))||!['cancelar','cobro'].includes(datos.accion))throw error(400,'Acción inválida');
 const filtro={_id:id,vendedorId:usuario._id,emisorId:{$type:'objectId'}};
 const previa=await repository.buscarPropia(filtro);if(!previa)throw error(404,'Reserva no disponible');
 await expiracion.procesar({productoId:previa.productoId});
 if(datos.accion==='cancelar')return presentar(await cancelarReservaConfirmada(filtro,true));
 if(datos.pagoRecibido!==true)throw error(400,'Confirma haber recibido el cobro fuera de MIO');
 const Cliente=require('../models/clientes');await Cliente.createIndexes();
 return repository.transaccion(async session=>{
  const r=await repository.buscarEnTransaccion(filtro,session);
  if(r?.estado==='pagada'&&r.pedidoId)return {pedidoId:r.pedidoId,repetida:true};
  if(!r||r.estado!=='confirmada'||r.comprobanteActualId||r.comprobanteRecibidoEn||r.pedidoId||+r.venceEn<=+reloj.ahora())throw error(409,'Reserva ya no disponible para cobro tradicional');
  const cliente=await Cliente.findOneAndUpdate({vendedorId:usuario._id,emisorId:r.emisorId},{$setOnInsert:{nombre:r.compradorNombre,vendedorId:usuario._id,emisorId:r.emisorId}},{session,upsert:true,returnDocument:'after',runValidators:true});
  const pedido=await require('./ventaReservaService').registrar(r,cliente._id,{ahora:reloj.ahora()},session);
  await require('../models/auditoriaComercial').create([{tipo:'cobro_tradicional',actorId:usuario._id,vendedorId:usuario._id,entidadId:r._id,reservaIds:[r._id],fecha:reloj.ahora()}],{session});
  return {pedidoId:pedido._id,repetida:false};
 });
}
module.exports = { crear, listar, obtener, configuracion, guardarConfiguracion, resolver, cancelar, gestionarTradicional, confirmarReserva };
