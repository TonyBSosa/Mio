const {test}=require('node:test');
const assert=require('node:assert/strict');
const audit=require('../src/scripts/auditarReservasLive');
const environment=()=>({NODE_ENV:'test',COMMERCE_ENABLED:'false',MIO_LIVE_AUDIT_DATABASE:'mio_staging',
  MIO_LIVE_AUDIT_HOST:'fixture.mongodb.net',MIO_LIVE_AUDIT_URI:'mongodb+srv://fixture:fixture@fixture.mongodb.net/mio_staging?retryWrites=true&w=majority'});
test('auditoría LIVE: destino y acción explícitos; ningún arranque o lectura implícita de otro perfil',async()=>{
  const env=environment();assert.equal(audit.configuration(env,['--read-only']).database,'mio_staging');
  for(const patch of [{MIO_LIVE_AUDIT_DATABASE:'mio_prod_v2'},{MIO_LIVE_AUDIT_HOST:'other.mongodb.net'},
    {MIO_LIVE_AUDIT_URI:env.MIO_LIVE_AUDIT_URI.replace('mio_staging','mio_prod_v2')},{NODE_ENV:'production'},
    {COMMERCE_ENABLED:'true'},{MONGO_URI:'PRIVATE'},{JWT_SECRET:'PRIVATE'},
    {MIO_LIVE_AUDIT_URI:env.MIO_LIVE_AUDIT_URI+'&tls=false'}]){
    let calls=0;const result=await audit.run({env:{...env,...patch},args:['--read-only'],createClient:()=>{calls++;}});
    assert.equal(result.status,'FAILED');assert.equal(calls,0);assert.doesNotMatch(JSON.stringify(result),/PRIVATE|mongodb/);
  }
  for(const args of [[],['--repair'],['--read-only','--repair']])assert.throws(()=>audit.configuration(env,args));
});
test('auditoría LIVE: pipeline cerrado sin escritura y salida exclusivamente de conteos',async()=>{
  const called=[];let closed=false;
  const result=await audit.run({env:environment(),args:['--read-only'],createClient:()=>({
    connect:async()=>called.push('connect'),close:async()=>{closed=true;},db:name=>{
      assert.equal(name,'mio_staging');return {collection:collection=>{
        assert.equal(collection,'solicitudes_apartado');return {aggregate:(pipeline,opts)=>{
          const serialized=JSON.stringify(pipeline);assert.doesNotMatch(serialized,/\$out|\$merge|\$function|\$where/);
          assert.equal(opts.allowDiskUse,false);assert.equal(opts.maxTimeMS,15000);assert.equal(opts.readConcern.level,'majority');
          called.push('aggregate');return {toArray:async()=>[{totals:[{totalLive:2,suspectedMisclassified:1,PRIVATE:'PRIVATE'}],byStatus:[{_id:'confirmada',count:1}]}]};
        }};
      }};
    }
  })});
  assert.equal(result.status,'PASSED');assert.equal(result.counts.totalLive,2);assert.equal(result.counts.suspectedMisclassified,1);
  assert.deepEqual(called,['connect','aggregate']);assert.equal(closed,true);assert.doesNotMatch(JSON.stringify(result),/PRIVATE|fixture/);
});
test('auditoría LIVE: errores del servidor no exponen URI ni detalles y cierran la conexión',async()=>{
  let closed=false;
  const result=await audit.run({env:environment(),args:['--read-only'],createClient:()=>({connect:async()=>{throw new Error('PRIVATE mongodb://credentials');},close:async()=>{closed=true;}})});
  assert.equal(result.code,'LIVE_AUDIT_READ_FAILED');assert.equal(closed,true);assert.doesNotMatch(JSON.stringify(result),/PRIVATE|mongodb/);
});
