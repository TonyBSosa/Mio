import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';
import { LiveActivo } from './live-activo';
import { PedidoService } from '../../services/pedido.service';
import { ClienteService } from '../../services/cliente.service';

describe('Prevención de envíos duplicados en LIVE', () => {
  beforeEach(() => TestBed.configureTestingModule({ imports: [LiveActivo], providers: [provideHttpClient(), provideRouter([])] }));
  it('envía un solo pedido mientras la respuesta está pendiente', () => {
    const comp = TestBed.createComponent(LiveActivo).componentInstance;
    const request = new Subject<any>();
    const crear = vi.spyOn(TestBed.inject(PedidoService), 'crearPedido').mockReturnValue(request);
    comp.liveActivo = { _id: 'live', estado: 'activo' };
    comp.pedido.clienteId = '507f1f77bcf86cd799439201'; comp.pedido.producto = 'Blusa'; comp.pedido.precio = 200;
    comp.guardarPedido(); comp.guardarPedido();
    expect(crear).toHaveBeenCalledTimes(1);
    request.error({ error: { mensaje: 'Reintenta el pedido' } });
    expect(comp.cargando).toBe(false);
    expect(comp.error).toBe('Reintenta el pedido');
  });
  it('no crea dos clientes rápidos mientras espera la primera respuesta', () => {
    const comp = TestBed.createComponent(LiveActivo).componentInstance;
    const crear = vi.spyOn(TestBed.inject(ClienteService), 'crearCliente').mockReturnValue(new Subject<any>());
    comp.liveActivo = { _id: 'live', estado: 'activo' }; comp.modoCliente = 'nuevo';
    comp.clienteRapido.nombre = 'Cliente de prueba'; comp.pedido.producto = 'Blusa';
    comp.guardarPedido(); comp.guardarPedido();
    expect(crear).toHaveBeenCalledTimes(1);
  });
});
