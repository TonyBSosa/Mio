const {test}=require('node:test'), assert=require('node:assert/strict');
const report=require('../src/services/reportePolicy'),metrics=require('../src/services/metricasPolicy');
test('fechas de Honduras: inclusivo inicial, exclusivo al siguiente día y quincenas',()=>{
 const p=report.fechas({desde:'2026-11-16',hasta:'2026-11-30'});
 assert.equal(p.inicio.toISOString(),'2026-11-16T06:00:00.000Z');assert.equal(p.fin.toISOString(),'2026-12-01T06:00:00.000Z');
 assert.equal(report.fechas({desde:'2028-02-16',hasta:'2028-02-29'}).fin.toISOString(),'2028-03-01T06:00:00.000Z');
 for(const query of [{desde:'2026-02-30',hasta:'2026-03-01'},{desde:'2026-11-30',hasta:'2026-11-16'},{desde:'2026-11-16'},{desde:{$gte:'2026-01-01'},hasta:'2026-11-30'}])assert.throws(()=>report.fechas(query),{status:400});
 assert.deepEqual(report.fechas({}),{});
});
test('CSV conserva Unicode, comillas y saltos, y neutraliza celdas controladas por usuarios',()=>{
 assert.equal(report.celda('Blusa "Ñ",\nverde'),'"Blusa ""Ñ"",\nverde"');
 for(const value of ['=1+1','+SUM(A1)','-1+2','@formula','  =1+1','\t=1','\r=1','\n=1','＝1+1','＋1','－1','＠formula'])
   assert.equal(report.celda(value)[1],'\t');
 assert.equal(report.celda(120.5),'"120.5"');assert(report.encabezado.startsWith('\uFEFF'));
});
test('moneda y unidades del reporte no cambian según agregación o exportación',()=>{
 const rows=[{cantidad:1,precio:0.1,estadoPago:'pagado'},{cantidad:1,precio:0.2},{precio:1.005,estadoPago:'pagado',estadoEntrega:'entregado'},{cantidad:1,precio:999,canceladoEn:new Date()}];
 const r=metrics.construirResumen('todos','',rows);
 assert.equal(r.totalVendido,1.31);assert.equal(r.totalPagado,1.11);assert.equal(r.totalPendientePago,0.2);
 assert.equal(r.unidadesVendidas,3);assert.equal(r.porcentajeCompletos,33);
 assert.equal(r.ticketPromedio,0.44);
 assert.equal(report.fechaLocal('2026-12-01T05:59:59Z'),'2026-11-30 23:59:59');
 assert.equal(metrics.construirResumen('todos','',[]).porcentajeCompletos,0);
});
