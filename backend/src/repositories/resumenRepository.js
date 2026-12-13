const Live = require('../models/lives');
const Pedido = require('../models/pedidos');
const Solicitud = require('../models/solicitudApartado');
const { alcance } = require('../services/reportePolicy');
const mongoose = require('mongoose');
const campos = 'cantidad precio estadoPago estadoEntrega planEntrega.tipo planEntrega.soloModalidad planEntrega.lugar planEntrega.fecha liveId createdAt clienteId producto reservaSolicitudId';
const buscarLivePorIdYVendedor = (liveId,vendedorId) => Live.findOne({_id:liveId,vendedorId}).select('nombre estado fecha createdAt').lean();
const consulta = (vendedorId,liveId='todos',periodo={}) => ({...alcance(vendedorId,liveId,periodo),canceladoEn:null});
const listar = (vendedorId,liveId,periodo) => Pedido.find(consulta(vendedorId,liveId,periodo)).select(campos).lean();
module.exports={
  buscarLivePorIdYVendedor,
  listarLivesPorVendedor:vendedorId=>Live.find({vendedorId}).select('nombre estado fecha createdAt').sort({createdAt:-1}).lean(),
  listarTodosPedidosPorVendedor:(vendedorId,periodo={})=>listar(vendedorId,periodo.liveId||'todos',periodo),
  listarPedidosPorLiveYVendedor:(liveId,vendedorId,periodo={})=>listar(vendedorId,liveId,periodo),
  listarPedidosDirectosPorVendedor:(vendedorId,periodo={})=>listar(vendedorId,'directa',periodo),
  contarCancelados:(vendedorId,liveId,periodo)=>Pedido.countDocuments({...alcance(vendedorId,liveId,periodo),canceladoEn:{$ne:null}}),
  estadosReservas:async(vendedorId,liveId,periodo)=>{
    const match=alcance(new mongoose.Types.ObjectId(vendedorId),liveId,periodo);
    if(match.liveId)match.liveId=new mongoose.Types.ObjectId(match.liveId);
    return Solicitud.aggregate([{$match:match},{$group:{_id:'$estado',cantidad:{$sum:1}}}]);
  },
  cursorExportacion:(vendedorId,liveId,periodo)=>Pedido.find(consulta(vendedorId,liveId,periodo)).select(campos).sort({createdAt:1,_id:1}).lean().cursor({batchSize:200}),
  consulta
};
