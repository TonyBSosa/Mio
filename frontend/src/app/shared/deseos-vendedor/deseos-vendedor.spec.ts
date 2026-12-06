import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { DeseosService } from '../../services/deseos.service';
import { DeseosVendedor } from './deseos-vendedor';
import { Pedidos } from '../../pages/pedidos/pedidos';
describe('Deseos y seguimiento del vendedor', () => {
  it('muestra los nombres devueltos por el servicio privado', () => {
    TestBed.configureTestingModule({ providers: [{ provide: DeseosService, useValue: {
      vendedor: () => of({ articulos: [{ _id: 'a', nombre: 'Camisa', personas: 2, compradores: ['Ana', 'Beatriz'] }], total: 1 }),
    } }] });
    const f = TestBed.createComponent(DeseosVendedor); f.detectChanges();
    expect(f.nativeElement.textContent).toContain('Ana');
    expect(f.nativeElement.textContent).toContain('Beatriz');
    expect(f.nativeElement.querySelectorAll('li').length).toBe(2);
  });
  it('una solicitud confirmada deja el grupo pendiente sin duplicarse', () => {
    const vista = Object.create(Pedidos.prototype) as Pedidos;
    const solicitud: any = { _id: 's1', estado: 'pendiente' };
    vista.apartadosFiltrados = [solicitud];
    expect(vista.gruposApartadosVisibles[0].titulo).toContain('pendientes');
    solicitud.estado = 'confirmada';
    expect(vista.gruposApartadosVisibles.length).toBe(0);
    vista.pedidosFiltrados = [];
    vista.pedidos = [];
    expect(vista.filasArticulos.length).toBe(1);
    expect(vista.filasArticulos[0].reserva._id).toBe('s1');
    vista.solicitudesApartado = [solicitud];
    expect(vista.totalPendientesEntrega).toBe(1);
    expect(vista.totalSinProgramar).toBe(1);
    solicitud.pedidoId = 'p1';
    vista.pedidos = [{ _id: 'p1', reservaSolicitudId: 's1', estadoEntrega: 'pendiente' }];
    vista.pedidosFiltrados = vista.pedidos;
    expect(vista.filasArticulos.length).toBe(1);
    expect(vista.filasArticulos[0].reserva).toBeUndefined();
    expect(vista.totalPendientesEntrega).toBe(1);
    delete solicitud.pedidoId; vista.pedidos = []; vista.pedidosFiltrados = [];
    solicitud.estado = 'cancelada';
    expect(vista.filasArticulos.length).toBe(0);
  });
});
