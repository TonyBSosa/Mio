const Pedido=require('../models/pedidos'),Solicitud=require('../models/solicitudApartado');
const inventory=require('./inventarioService');
const fail=message=>Object.assign(new Error(message),{status:409});
// Única transición de reserva a venta: utilizada por comprobantes y cobro tradicional.
async function registrar(reserva,clienteId,{comprobanteId,ahora=new Date()}={},session){
 if(!session?.inTransaction())throw fail('Transacción requerida');
 if(!await inventory.mantieneReserva(reserva,session)||!Number.isFinite(reserva.precioConfirmado))throw fail('La reserva perdió su bloqueo o precio confirmado');
 if(await Pedido.exists({canceladoEn:null,productoId:reserva.productoId,vendedorId:reserva.vendedorId}).session(session))throw fail('El artículo ya tiene un pedido asociado');
 const [pedido]=await Pedido.create([{clienteId,vendedorId:reserva.vendedorId,liveId:reserva.liveId,productoId:reserva.productoId,reservaSolicitudId:reserva._id,comprobanteId,confirmacionCompraId:reserva.confirmacionCompraId,producto:reserva.productoNombre,cantidad:1,precio:reserva.precioConfirmado,estadoPago:'pagado',estadoEntrega:'pendiente'}],{session});
 await inventory.confirmarVenta(reserva,pedido,session);
 const updated=await Solicitud.updateOne({_id:reserva._id,estado:reserva.estado},{$set:{estado:'pagada',pagadoEn:ahora,pedidoId:pedido._id}},{session,runValidators:true});
 if(updated.matchedCount!==1)throw fail('La reserva cambió');
 return pedido;
}
module.exports={registrar};
