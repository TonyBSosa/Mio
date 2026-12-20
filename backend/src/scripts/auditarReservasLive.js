// Diagnóstico explícito solo de conteos. Sin aplicación, modelos, índices ni vencimientos.
const STATES=['pendiente','confirmada','rechazada','expirada','cancelada','comprobante_en_revision','comprobante_rechazado','pagada'];
const ACTIVE=['confirmada','comprobante_en_revision','comprobante_rechazado','pagada'];
const COUNTS=['totalLive','validLive','otherStructuralMismatch','suspectedMisclassified','activeMisclassified',
  'overdueMisclassified','misclassifiedHoldingStock','misclassifiedMissingProduct','misclassifiedDifferentStockReference','misclassifiedWithOrder'];
class AuditError extends Error{constructor(code){super('Auditoría LIVE no completada');this.code=code;}}
function configuration(env=process.env,args=process.argv.slice(2)){
  let uri;try{uri=new URL(env.MIO_LIVE_AUDIT_URI);}catch{throw new AuditError('LIVE_AUDIT_CONFIG');}
  if(args.length!==1||args[0]!=='--read-only'||env.NODE_ENV!=='test'||env.COMMERCE_ENABLED!=='false'||
    env.MONGO_URI||env.JWT_SECRET||env.MIO_DEV_PROFILE||env.MIO_LIVE_AUDIT_DATABASE!=='mio_staging'||
    uri.protocol!=='mongodb+srv:'||uri.pathname!=='/mio_staging'||uri.hostname!==env.MIO_LIVE_AUDIT_HOST||
    !/^[a-z0-9.-]+\.mongodb\.net$/.test(uri.hostname)||!uri.username||!uri.password||uri.port||uri.hash||
    [...uri.searchParams.keys()].some(k=>!['retryWrites','w','appName','authSource'].includes(k)))throw new AuditError('LIVE_AUDIT_CONFIG');
  return {uri:env.MIO_LIVE_AUDIT_URI,database:'mio_staging'};
}
function pipeline(cutoff){
  const condition={ $and:[{$eq:['$canalOrigen','live']},{$eq:[{$type:'$emisorId'},'objectId']},
    {$eq:[{$type:'$liveId'},'objectId']},{$eq:[{$ifNull:['$compradorId',null]},null]}]};
  const count=condition=>({$sum:{$cond:[condition,1,0]}});
  return [{$match:{commercialVersion:'live-beta-v1'}},
    {$project:{estado:1,esPrueba:1,emisorId:1,liveId:1,compradorId:1,canalOrigen:1,productoId:1,vendedorId:1,
      venceEn:1,corregirHasta:1,pedidoId:1}},
    {$set:{canonical:condition}},
    {$set:{suspect:{$and:['$canonical',{$ne:[{$ifNull:['$esPrueba',null]},true]}]}}},
    {$lookup:{from:'productos',let:{p:'$productoId',v:'$vendedorId',r:'$_id',suspect:'$suspect'},pipeline:[
      {$match:{$expr:{$and:['$$suspect',{$eq:['$_id','$$p']},{$eq:['$vendedorId','$$v']}]}}},
      {$project:{_id:0,holds:{$and:[{$eq:['$estado','apartado']},{$eq:['$reservaSolicitudId','$$r']}]},
        sameReference:{$eq:['$reservaSolicitudId','$$r']},hasOrder:{$ne:[{$ifNull:['$asignacionPedidoId',null]},null]}}}
    ],as:'stock'}},
    {$facet:{totals:[{$group:{_id:null,totalLive:{$sum:1},validLive:count({$and:['$canonical',{$eq:['$esPrueba',true]}]}),
      otherStructuralMismatch:count({$not:['$canonical']}),suspectedMisclassified:count('$suspect'),
      activeMisclassified:count({$and:['$suspect',{$in:['$estado',ACTIVE]}]}),
      overdueMisclassified:count({$and:['$suspect',{$or:[
        {$and:[{$eq:['$estado','confirmada']},{$eq:[{$type:'$venceEn'},'date']},{$lte:['$venceEn',cutoff]}]},
        {$and:[{$eq:['$estado','comprobante_rechazado']},{$eq:[{$type:'$corregirHasta'},'date']},{$lte:['$corregirHasta',cutoff]}]}
      ]}]}),misclassifiedHoldingStock:count({$and:['$suspect',{$eq:[{$arrayElemAt:['$stock.holds',0]},true]}]}),
      misclassifiedMissingProduct:count({$and:['$suspect',{$eq:[{$size:'$stock'},0]}]}),
      misclassifiedDifferentStockReference:count({$and:['$suspect',{$gt:[{$size:'$stock'},0]},{$ne:[{$arrayElemAt:['$stock.sameReference',0]},true]}]}),
      misclassifiedWithOrder:count({$and:['$suspect',{$or:[{$ne:[{$ifNull:['$pedidoId',null]},null]},{$eq:[{$arrayElemAt:['$stock.hasOrder',0]},true]}]}]})}}],
      byStatus:[{$match:{suspect:true}},{$group:{_id:{$cond:[{$in:['$estado',STATES]},'$estado','otro']},count:{$sum:1}}},{$sort:{_id:1}}]}}
  ];
}
async function query(db,cutoff=new Date()){
  if(!(cutoff instanceof Date)||!Number.isFinite(+cutoff))throw new AuditError('LIVE_AUDIT_CONFIG');
  const [row]=await db.collection('solicitudes_apartado').aggregate(pipeline(cutoff),{
    maxTimeMS:15000,allowDiskUse:false,readConcern:{level:'majority'},comment:'MIO-TK02-read-only-counts'}).toArray();
  const counts=Object.fromEntries(COUNTS.map(key=>[key,row?.totals?.[0]?.[key]??0]));
  if(Object.values(counts).some(n=>!Number.isSafeInteger(n)||n<0))throw new AuditError('LIVE_AUDIT_RESULT');
  const byStatus=(row?.byStatus||[]).map(r=>{
    if(![...STATES,'otro'].includes(r._id)||!Number.isSafeInteger(r.count)||r.count<0)throw new AuditError('LIVE_AUDIT_RESULT');
    return {estado:r._id,count:r.count};
  });
  return {...counts,byStatus};
}
async function run({env=process.env,args=process.argv.slice(2),createClient}={}){
  let client,phase='configuration';
  try{
    const config=configuration(env,args);
    client=createClient?createClient(config):new (require('mongoose').mongo.MongoClient)(config.uri,{
      serverSelectionTimeoutMS:10000,socketTimeoutMS:20000,maxPoolSize:1,appName:'MIO-TK02-read-only-audit'});
    phase='connection';await client.connect();const db=client.db(config.database);
    phase='counts';
    const counts=await query(db);
    return {status:'PASSED',readOnly:true,database:config.database,measuredAt:new Date().toISOString(),counts};
  }catch(error){
    const code=error instanceof AuditError?error.code:error?.code===18?'LIVE_AUDIT_AUTH_FAILED':error?.code===13?'LIVE_AUDIT_READ_FORBIDDEN':
      error?.name==='MongoServerSelectionError'?'LIVE_AUDIT_CONNECTION_FAILED':'LIVE_AUDIT_READ_FAILED';
    return {status:'FAILED',readOnly:true,phase,code};
  }
  finally{try{if(client)await client.close();}catch{ /* No exponer errores del driver durante el cierre. */ }}
}
if(require.main===module)run().then(result=>{console.log(JSON.stringify(result));if(result.status!=='PASSED')process.exitCode=1;});
module.exports={configuration,pipeline,query,run};
