const assert=require('node:assert/strict'),http=require('node:http'),mongoose=require('mongoose');
function csvRows(text) {
 const rows=[],row=[];let cell='',quoted=false;
 for(let i=text.charCodeAt(0)===0xfeff?1:0;i<text.length;i++){
   const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;}
   else if(c===','&&!quoted){row.push(cell);cell='';}
   else if(c==='\r'&&text[i+1]==='\n'&&!quoted){row.push(cell);rows.push([...row]);row.length=0;cell='';i++;}
   else cell+=c;
 }return rows;
}
module.exports=async parent=>parent.test('M9-06: cohortes, CSV, fechas y permisos en MongoDB real',async t=>{
 const User=require('../../src/models/users'),Live=require('../../src/models/lives'),Pedido=require('../../src/models/pedidos'),Reserva=require('../../src/models/solicitudApartado'),Cliente=require('../../src/models/clientes');
 const O=mongoose.Types.ObjectId,ids=Array.from({length:6},()=>new O()),lives=[new O(),new O(),new O()],client=new O(),reserves=[new O(),new O(),new O(),new O()];
 await Promise.all([Live.init(),Pedido.init(),Reserva.init(),Cliente.init()]);
 await User.insertMany(ids.map((_id,i)=>({_id,nombre:'M906 '+i,email:_id+'@example.invalid',password:'hash-sintetico',rol:i===3?'cliente':i===4?'admin':'vendedor',estado:'activo',emailVerifiedAt:new Date(),emailVerificationRequired:false})));
 await Live.insertMany(lives.map((_id,i)=>({_id,nombre:i===0?'@SUM(1+1)':i===1?'Feria "Ñ",\nEspecial':'Otro vendedor',vendedorId:ids[i===2?1:0],estado:'finalizado'})));
 await Cliente.create({_id:client,vendedorId:ids[0],nombre:'Dato personal no exportable',telefono:'555-PRIVADO'});
 const rows=[
  {createdAt:'2026-11-16T06:00:00Z',cantidad:2,precio:100,estadoPago:'pagado',estadoEntrega:'entregado',liveId:lives[0],reservaSolicitudId:reserves[0],producto:'=HYPERLINK("https://example.invalid","Árbol")'},
  {createdAt:'2026-12-01T05:59:59.999Z',cantidad:1,precio:50,estadoPago:'pendiente',estadoEntrega:'entregado',liveId:lives[0],reservaSolicitudId:reserves[1],producto:'Blusa "Ñ",\nverde'},
  {createdAt:'2026-11-20T12:00:00Z',cantidad:1,precio:80,estadoPago:'pagado',estadoEntrega:'pendiente',liveId:lives[1],producto:'Bolsa'},
  {createdAt:'2026-11-25T12:00:00Z',cantidad:1,precio:40,estadoPago:'pendiente',estadoEntrega:'pendiente',producto:'  +SUM(1,2)'},
  {createdAt:'2026-11-25T12:00:00Z',cantidad:1,precio:999,estadoPago:'pagado',estadoEntrega:'entregado',liveId:lives[0],canceladoEn:'2026-12-02T12:00:00Z',producto:'CANCELADA_NO_EXPORTAR'},
  {createdAt:'2026-11-16T05:59:59.999Z',cantidad:1,precio:500,estadoPago:'pagado',estadoEntrega:'entregado',liveId:lives[0],producto:'ANTES_NO_EXPORTAR'},
  {createdAt:'2026-12-01T06:00:00Z',cantidad:1,precio:600,estadoPago:'pagado',estadoEntrega:'entregado',liveId:lives[0],producto:'DESPUES_NO_EXPORTAR'},
  {createdAt:'2026-11-21T12:00:00Z',cantidad:1,precio:9000,vendedorId:ids[1],estadoPago:'pagado',estadoEntrega:'entregado',liveId:lives[2],producto:'AJENO_NO_EXPORTAR'}
 ];
 await Pedido.collection.insertMany(rows.map(r=>({...r,_id:new O(),vendedorId:r.vendedorId||ids[0],clienteId:client,createdAt:new Date(r.createdAt),canceladoEn:r.canceladoEn?new Date(r.canceladoEn):null})));
 await Reserva.collection.insertMany(['pagada','confirmada','expirada','cancelada'].map((estado,i)=>({_id:reserves[i],vendedorId:ids[0],compradorId:ids[3],productoId:new O(),estado,createdAt:new Date('2026-11-18T12:00:00Z'),liveId:i<2?lives[0]:undefined,compradorNombre:'PRIVADO'})));
 const secret=process.env.JWT_SECRET;process.env.JWT_SECRET=require('node:crypto').randomBytes(32).toString('hex');
 t.after(()=>{if(secret===undefined)delete process.env.JWT_SECRET;else process.env.JWT_SECRET=secret;});
 const sessions=require('../../src/services/sessionService'),tokens=[];
 for(const id of ids)tokens.push(await sessions.generarToken(await User.findById(id).select('+password')));
 const server=require('../../src/expressApp').listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
 t.after(()=>{server.closeAllConnections();server.close();});
 const request=(route,user=0)=>new Promise((resolve,reject)=>{
  const req=http.get({hostname:'127.0.0.1',port:server.address().port,path:'/api/resumen/'+route,headers:user===null?{}:{Authorization:'Bearer '+tokens[user]}},res=>{
   const data=[];res.on('data',b=>data.push(b));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,text:Buffer.concat(data).toString('utf8')}));
  });req.on('error',reject);
 });
 const params='finDia=2026-12-01T06:00:00Z&liveId=todos&desde=2026-11-16&hasta=2026-11-30';
 const report=async(query=params,user=0)=>{const response=await request('indicadores?'+query,user);assert.equal(response.status,200,response.text);return JSON.parse(response.text);};
 await t.test('cuatro pedidos, pago y entrega independientes, cancelaciones y reservas sin doble conteo',async()=>{
  const data=await report(),r=data.resumen;
  assert.equal(r.totalPedidos,4);assert.equal(r.unidadesVendidas,5);assert.equal(r.totalVendido,370);assert.equal(r.totalPagado,280);assert.equal(r.totalPendientePago,90);
  assert.equal(r.totalEntregados,2);assert.equal(r.porcentajeCompletos,25);assert.equal(r.matrizOperativa.entregadosPorCobrar.pedidos,1);
  assert.equal(data.canceladosExcluidos,1);assert.equal(data.pedidosSinReserva,2);assert.equal(data.reservas.total,4);
  assert.deepEqual(data.reservas.estados,{pagada:1,confirmada:1,expirada:1,cancelada:1});
  assert.equal(data.comparativa.find(l=>String(l.id)===String(lives[0])).totalVendido,250);
  assert.equal(data.comparativa.find(l=>String(l.id)===String(lives[1])).totalVendido,80);
 });
 await t.test('LIVE, venta directa, quincenas contiguas y límite de mes Honduras',async()=>{
  assert.equal((await report(params.replace('liveId=todos','liveId='+lives[0]))).resumen.totalVendido,250);
  assert.equal((await report(params.replace('liveId=todos','liveId=directa'))).resumen.totalVendido,40);
  const first=await report(params.replace('2026-11-16&hasta=2026-11-30','2026-11-01&hasta=2026-11-15'));
  assert.equal(first.resumen.totalVendido,500);
  const next=await report(params.replace('2026-11-16&hasta=2026-11-30','2026-12-01&hasta=2026-12-01'));assert.equal(next.resumen.totalVendido,600);
 });
 await t.test('CSV tiene los mismos totales, Unicode y defensas ante fórmulas, sin datos privados',async()=>{
  const response=await request('exportar?'+params);
  assert.equal(response.status,200);assert.equal(response.headers['cache-control'],'no-store');assert.match(response.headers['content-type'],/text\/csv/);
  const parsed=csvRows(response.text);assert.equal(parsed.length,5);assert.equal(parsed[0].length,12);
  assert.equal(parsed.slice(1).reduce((sum,row)=>sum+Number(row[6]),0),370);
  assert.equal(parsed.slice(1).reduce((sum,row)=>sum+Number(row[7]),0),280);
  assert.equal(parsed.slice(1).reduce((sum,row)=>sum+Number(row[8]),0),90);
  assert.equal(parsed[1][2][0],'\t');assert.equal(parsed[1][3][0],'\t');
  assert.equal(parsed[2][2],'Feria \"Ñ\",\nEspecial'); // Orden por createdAt: LIVE2 viene antes que venta directa.
  assert(parsed.some(r=>r[3]==='Blusa \"Ñ\",\nverde'));
  assert.doesNotMatch(response.text,/NO_EXPORTAR|PRIVADO|password|telefono|@example.invalid|comprobanteId/);
 });
 await t.test('vendedor sin actividad y CSV vacío con encabezado',async()=>{
  const data=await report(params,2);assert.equal(data.resumen.totalPedidos,0);assert.equal(data.resumen.porcentajeCompletos,0);assert.equal(data.reservas.total,0);
  const response=await request('exportar?'+params,2);assert.equal(csvRows(response.text).length,1);
 });
 await t.test('roles y manipulación manual de parámetros no permiten cruzar tiendas',async()=>{
  for(const user of [null,3,4])for(const route of ['indicadores?'+params,'exportar?'+params])assert.equal((await request(route,user)).status,user===null?401:403);
  for(const route of ['indicadores?','exportar?'])assert.equal((await request(route+params.replace('liveId=todos','liveId='+lives[2]))).status,404);
  const data=await report(params+'&vendedorId='+ids[1]);assert.equal(data.resumen.totalVendido,370);
  const csv=await request('exportar?'+params+'&vendedorId='+ids[1]);assert(!csv.text.includes('AJENO_NO_EXPORTAR'));
  assert.equal((await request('indicadores?'+params.replace('2026-11-16&hasta=2026-11-30','2026-02-30&hasta=2026-11-30'))).status,400);
 });
 const repo=require('../../src/repositories/resumenRepository'),period=require('../../src/services/reportePolicy').fechas({desde:'2026-11-16',hasta:'2026-11-30'});
 const explain=await Pedido.find(repo.consulta(ids[0],'todos',period)).explain('executionStats');
 t.diagnostic(JSON.stringify({performance:{indexUsed:JSON.stringify(explain.queryPlanner.winningPlan).includes('IXSCAN'),documentsExamined:explain.executionStats.totalDocsExamined,documentsReturned:explain.executionStats.nReturned}}));
});
