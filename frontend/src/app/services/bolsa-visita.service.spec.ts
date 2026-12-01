import { BolsaVisitaService } from './bolsa-visita.service';
describe('Bolsa de visita: referencias sin autoridad comercial',()=>{
  it('conserva selección al volver del login dentro de la misma aplicación',()=>{const bag=new BolsaVisitaService();bag.deTienda('tienda').add('producto');expect([...bag.deTienda('tienda')]).toEqual(['producto']);});
  it('separa tiendas y una visita nueva no hereda selección',()=>{const bag=new BolsaVisitaService();bag.deTienda('a').add('p');expect(bag.deTienda('b').size).toBe(0);expect(new BolsaVisitaService().deTienda('a').size).toBe(0);});
});
