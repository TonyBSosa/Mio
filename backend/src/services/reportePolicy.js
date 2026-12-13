const { calcularTotalPedido, cantidadPedido } = require('./metricasPolicy');
const invalid = mensaje => Object.assign(new Error(mensaje),{status:400,mensaje});
function fechas(query = {}) {
  const {desde,hasta} = query;
  if (desde === undefined && hasta === undefined) return {};
  const valid = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(+new Date(value+'T06:00:00.000Z')) && new Date(value+'T06:00:00.000Z').toISOString().slice(0,10) === value;
  if (!valid(desde) || !valid(hasta) || desde > hasta) throw invalid('Indica una fecha inicial y final válidas, en ese orden.');
  const fin = new Date(hasta+'T06:00:00.000Z');fin.setUTCDate(fin.getUTCDate()+1);
  return {desde,hasta,inicio:new Date(desde+'T06:00:00.000Z'),fin};
}
function alcance(vendedorId, liveId='todos', periodo={}) {
  const match={vendedorId};
  if (liveId==='directa') match.liveId=null;
  else if(liveId!=='todos') match.liveId=liveId;
  if(periodo.inicio)match.createdAt={$gte:periodo.inicio,$lt:periodo.fin};
  return match;
}
const dateFormatter = new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Tegucigalpa',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
function fechaLocal(value) {const date=new Date(value);return value && Number.isFinite(+date)?dateFormatter.format(date):'';}
function celda(value) {
  let text=String(value??'').replace(/\u0000/g,'');
  // Campo textual peligroso: tabulación DENTRO de las comillas (OWASP), sin macros.
  if (/^[\s\uFEFF]*[=+\-@＝＋－＠]/u.test(text) || /^[\t\r\n]/.test(text)) text='\t'+text;
  return '"'+text.replace(/"/g,'""')+'"';
}
const linea = values => values.map(celda).join(',')+'\r\n';
const encabezado = '\uFEFF'+linea(['Fecha del pedido (Honduras)','Origen','LIVE','Artículo','Unidades','Precio unitario (L)','Venta registrada (L)','Pago registrado (L)','Pendiente de cobro (L)','Estado de pago','Estado de entrega','Pedido completo']);
function fila(pedido, nombres) {
  const total=calcularTotalPedido(pedido), pagado=pedido.estadoPago==='pagado',entregado=pedido.estadoEntrega==='entregado';
  return linea([fechaLocal(pedido.createdAt),pedido.liveId?'LIVE':'Directa',pedido.liveId?nombres.get(String(pedido.liveId))||'LIVE no disponible':'Sin LIVE',
    pedido.producto||'Sin artículo',cantidadPedido(pedido),String(Number(pedido.precio)||0),total.toFixed(2),
    (pagado?total:0).toFixed(2),(!pagado?total:0).toFixed(2),pagado?'Pagado':'Pendiente',entregado?'Entregado':'Pendiente',pagado&&entregado?'Sí':'No']);
}
module.exports={fechas,alcance,fechaLocal,celda,linea,encabezado,fila};
