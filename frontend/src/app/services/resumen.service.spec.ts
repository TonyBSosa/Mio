import {fechaHonduras,finDiaHonduras} from './resumen.service';
describe('Fechas comerciales independientes de la zona del navegador',()=>{
 it('mantiene el último segundo de quincena en Honduras y cierra a las 06 UTC',()=>{
   const date=new Date('2026-12-01T05:59:59.999Z');
   expect(fechaHonduras(date)).toBe('2026-11-30');
   expect(finDiaHonduras(date)).toBe('2026-12-01T06:00:00.000Z');
   expect(fechaHonduras(new Date('2026-12-01T06:00:00Z'))).toBe('2026-12-01');
 });
});