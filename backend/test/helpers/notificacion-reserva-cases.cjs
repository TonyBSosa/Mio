const assert = require('node:assert/strict');
const mongoose = require('mongoose');
module.exports = async parent => parent.test('M9-07: aviso durable de reserva aceptada', async t => {
  const User = require('../../src/models/users'), Producto = require('../../src/models/productos');
  const Reserva = require('../../src/models/solicitudApartado'), Perfil = require('../../src/models/perfilVendedor');
  const Aviso = require('../../src/models/notificacionReserva');
  const service = require('../../src/services/notificacionReservaService'), requests = require('../../src/services/solicitudApartadoService');
  const previous = { COMMERCIAL_RESERVATION_EMAIL_ENABLED:process.env.COMMERCIAL_RESERVATION_EMAIL_ENABLED,
    COMMERCE_ENABLED:process.env.COMMERCE_ENABLED };
  Object.assign(process.env,{COMMERCIAL_RESERVATION_EMAIL_ENABLED:'true',COMMERCE_ENABLED:'true'});
  t.after(()=>{for(const[k,v]of Object.entries(previous))if(v===undefined)delete process.env[k];else process.env[k]=v;});
  let now = +require('../../src/services/reloj').ahora(), n=0;
  const [seller,other,buyer,unverified] = await User.create(['vendedor','vendedor','cliente','cliente'].map((rol,i)=>({
    nombre:'M907 sintético '+i, email:'m907-'+i+'@mio-dev.invalid', password:'synthetic-not-login',rol,estado:'activo',
    emailVerifiedAt:i===3?null:new Date(now),emailVerificationRequired:true
  })));
  const external = await User.create({nombre:'Sin cuenta con correo',rol:'cliente',authenticationMode:'external'});
  await Perfil.create({vendedorId:seller._id,nombrePublico:'Tienda M907',plazoReservaDias:3});
  await service.asegurarIndices();
  const pending = async (user=buyer) => {
    const p=await Producto.create({nombre:'Pieza M907',vendedorId:seller._id,codigo:'M907-'+(++n),precio:100});
    const dto=await requests.crear({productoId:p.id},user);
    return String(dto._id);
  };
  const accept = async (user=buyer) => {const id=await pending(user);await requests.resolver(id,'confirmar',seller);return id;};
  const row = id => Aviso.findOne({reservaId:id}).lean();
  const reset = async () => Aviso.deleteMany({});
  const logs=[];
  const worker = enviar => service.crearProcesador({enviar,ahora:()=>new Date(now),
    escribir:(...args)=>logs.push(require('../../src/services/operationalLog').record(...args))});
  await t.test('aceptación genera un único pendiente; vendedor ajeno y repetición no generan avisos',async()=>{
    const id=await pending();
    await assert.rejects(requests.resolver(id,'confirmar',other),{status:404});
    assert.equal(await row(id),null);
    await requests.resolver(id,'confirmar',seller);
    assert.equal((await row(id)).estado,'pendiente');
    await assert.rejects(requests.resolver(id,'confirmar',seller),{status:409});
    assert.equal(await Aviso.countDocuments({reservaId:id}),1);
    assert.equal((await Reserva.findById(id)).estado,'confirmada');
  });
  await t.test('sin verificar, sin correo o flag apagado: reserva válida sin aviso',async()=>{
    await reset();
    for(const user of [unverified]) {const id=await accept(user);assert.equal(await row(id),null);}
    process.env.COMMERCIAL_RESERVATION_EMAIL_ENABLED='false';
    const id=await accept();assert.equal(await row(id),null);
    assert.equal(await worker(()=>{throw new Error('No enviar');}).procesarUno(),false);
    process.env.COMMERCIAL_RESERVATION_EMAIL_ENABLED='true';
  });
  await t.test('rollback comercial también revierte el pendiente',async()=>{
    const id=await pending();
    await assert.rejects(mongoose.connection.transaction(async session=>{
      await requests.confirmarReserva({_id:id,vendedorId:seller._id},3,{session});
      throw new Error('rollback sintético');
    }),/rollback/);
    assert.equal((await Reserva.findById(id)).estado,'pendiente');assert.equal(await row(id),null);
  });
  await t.test('dos aceptaciones concurrentes y dos workers: un único envío simulado',async()=>{
    await reset();const id=await pending();
    const results=await Promise.allSettled([requests.resolver(id,'confirmar',seller),requests.resolver(id,'confirmar',seller)]);
    assert.equal(results.filter(x=>x.status==='fulfilled').length,1);
    let calls=0;const w=worker(async()=>{calls++;return{simulated:true};});
    await Promise.all([w.procesarUno(),worker(async()=>{calls++;return{simulated:true};}).procesarUno()]);
    assert.equal(calls,1);assert.equal((await row(id)).estado,'simulado');
  });
  await t.test('fallo temporal preserva reserva, espera y termina tras tres intentos',async()=>{
    await reset();const id=await accept();let calls=0;
    const w=worker(async()=>{calls++;throw Object.assign(new Error('datos privados'),{deliveryDisposition:'temporary',code:'ERATELIMIT'});});
    await w.procesarUno();assert.equal((await row(id)).estado,'pendiente');
    assert.equal(await w.procesarUno(),false);assert.equal(calls,1);
    now+=60001;await w.procesarUno();now+=300001;await w.procesarUno();
    assert.equal(calls,3);assert.equal((await row(id)).estado,'fallido');
    assert.equal((await Reserva.findById(id)).estado,'confirmada');
  });
  await t.test('rechazo definitivo y timeout ambiguo no reenvían',async()=>{
    for(const disposition of ['permanent','ambiguous']){
      await reset();const id=await accept();let calls=0;
      const w=worker(async()=>{calls++;throw Object.assign(new Error('private'),{deliveryDisposition:disposition});});
      await w.procesarUno();now+=600000;await w.procesarUno();
      assert.equal(calls,1);assert.equal((await row(id)).estado,disposition==='permanent'?'fallido':'desconocido');
    }
  });
  await t.test('correo cambiado, cuenta deshabilitada y reserva cancelada se omiten',async()=>{
    for(const reason of ['email','estado','reserva']){
      await reset();const id=await accept();
      if(reason==='email')await User.updateOne({_id:buyer._id},{$set:{email:'changed@mio-dev.invalid'}});
      if(reason==='estado')await User.updateOne({_id:buyer._id},{$set:{estado:'inactivo'}});
      if(reason==='reserva')await Reserva.updateOne({_id:id},{$set:{estado:'cancelada'}});
      let calls=0;await worker(async()=>{calls++;return{simulated:true};}).procesarUno();
      assert.equal(calls,0);assert.equal((await row(id)).estado,'omitido');
      await User.updateOne({_id:buyer._id},{$set:{email:'m907-2@mio-dev.invalid',estado:'activo'}});
    }
  });
  await t.test('lease perdido: preparar se recupera; envío abandonado queda desconocido',async()=>{
    await reset();const id=await accept();
    await Aviso.updateOne({reservaId:id},{$set:{estado:'preparando',claim:'stale',bloqueoHasta:new Date(now-1)}});
    await worker(async()=>({simulated:true})).procesarUno();assert.equal((await row(id)).estado,'simulado');
    const second=await accept();
    await Aviso.updateOne({reservaId:second},{$set:{estado:'enviando',intentos:1,claim:'stale',bloqueoHasta:new Date(now-1)}});
    let calls=0;await worker(async()=>{calls++;}).procesarUno();
    assert.equal(calls,0);assert.equal((await row(second)).estado,'desconocido');
  });
  await t.test('reinicio real: otro proceso recupera pendiente persistido sin proveedor externo',async()=>{
    await reset();const id=await accept();
    const {spawn}=require('node:child_process');
    const code = `const m=require('mongoose');(async()=>{await m.connect(process.env.LOCAL_TEST_URI);const s=require('./src/services/notificacionReservaService');await s.crearProcesador({ahora:()=>new Date(Number(process.env.TEST_NOW)),enviar:async()=>({simulated:true}),escribir:()=>{}}).procesarUno();await m.disconnect();})().catch(()=>{process.exitCode=1});`;
    const env={LOCAL_TEST_URI:mongoose.connection.client.s.url,TEST_NOW:String(now),COMMERCIAL_RESERVATION_EMAIL_ENABLED:'true'};
    for(const k of ['SystemRoot','WINDIR','PATH','TEMP','TMP'])if(process.env[k])env[k]=process.env[k];
    const child=spawn(process.execPath,['-e',code],{cwd:require('node:path').resolve(__dirname,'../..'),env,windowsHide:true,stdio:'ignore'});
    const exit=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',resolve);});
    assert.equal(exit,0);assert.equal((await row(id)).estado,'simulado');
  });
  await t.test('destinatario sin cuenta MIO o correo válido: no se crea aviso',async()=>{
    await reset();
    await mongoose.connection.transaction(async session=>{
      await service.registrar({_id:new mongoose.Types.ObjectId(),emisorId:new mongoose.Types.ObjectId()},session);
      await service.registrar({_id:new mongoose.Types.ObjectId(),compradorId:external._id,vendedorId:seller._id},session);
    });
    assert.equal(await Aviso.countDocuments({}),0);
    await User.updateOne({_id:buyer._id},{$set:{email:'invalid-email'}});
    const id=await accept();assert.equal(await row(id),null);
    await User.updateOne({_id:buyer._id},{$set:{email:'m907-2@mio-dev.invalid'}});
  });
  await t.test('persistir resultado falla después de aceptar: no repetir envío al recuperar',async()=>{
    await reset();const id=await accept();let calls=0;
    const original=Aviso.updateOne;
    const w=worker(async()=>{
      calls++;
      Aviso.updateOne=()=>Promise.reject(new Error('persistencia simulada'));
      return{simulated:true};
    });
    try { await assert.rejects(w.procesarUno(),/persistencia simulada/); }
    finally { Aviso.updateOne=original; }
    assert.equal((await row(id)).estado,'enviando');
    now+=120001;
    await worker(async()=>{calls++;return{simulated:true};}).procesarUno();
    assert.equal(calls,1);assert.equal((await row(id)).estado,'desconocido');
  });
  await t.test('rechazo temporal seguido de aceptación: un reintento seguro, sin envío posterior',async()=>{
    await reset();const id=await accept();let calls=0;
    const w=worker(async email=>{
      calls++;
      if(calls===1)throw Object.assign(new Error('cuota simulada'),{deliveryDisposition:'temporary',code:'ERATELIMIT'});
      return{accepted:[email]};
    });
    await w.procesarUno();now+=60001;await w.procesarUno();
    assert.equal((await row(id)).estado,'aceptado');assert.equal((await row(id)).intentos,2);
    now+=600000;assert.equal(await w.procesarUno(),false);assert.equal(calls,2);
  });
  await t.test('reserva de otro vendedor o comprador no se utiliza como destino',async()=>{
    for(const field of ['vendedorId','compradorId']){
      await reset();const id=await accept();
      await Aviso.collection.updateOne({reservaId:new mongoose.Types.ObjectId(id)},{$set:{[field]:other._id}});
      let calls=0;await worker(async()=>{calls++;return{simulated:true};}).procesarUno();
      assert.equal(calls,0);assert.equal((await row(id)).estado,'omitido');
    }
  });
  await t.test('logs sin destinatarios, contenido, errores ni IDs comerciales; no transporte real',async()=>{
    const serialized=JSON.stringify(logs);
    assert.match(serialized,/notification_simulado/);
    assert.doesNotMatch(serialized,/mio-dev.invalid|datos privados|private|synthetic-not-login|reservaId|compradorId/);
    console.log('M9-07 LOG SIMULADO '+JSON.stringify(logs.find(x=>x.event==='notification_simulado')));
  });
});
