import { ChangeDetectorRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { LiveActivo } from './live-activo';
import { ToastService } from '../../services/toast.service';

import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { PedidoService } from '../../services/pedido.service';
import { ClienteService } from '../../services/cliente.service';

describe('Captura rápida de pedidos', () => {
  let c: LiveActivo;
  let productos: any, pedidos: any, clientes: any;
  const pieza = { _id: 'p1', nombre: 'Blusa', codigo: 'BLUSA-1', precio: 200, estado: 'activo' };
  beforeEach(() => {
    productos = {
      crearProducto: vi.fn().mockReturnValue(of(pieza)),
      buscarDisponibles: vi.fn().mockReturnValue(of({ articulos: [] })),
    };
    pedidos = { crearPedido: vi.fn().mockReturnValue(new Subject()) };
    clientes = { crearCliente: vi.fn().mockReturnValue(of({ _id: 'c1', nombre: 'Ana' })) };
    TestBed.configureTestingModule({
      providers: [{ provide: ToastService, useValue: { exito: vi.fn() } }],
    });
    c = TestBed.runInInjectionContext(
      () =>
        new LiveActivo(
          {} as any,
          clientes,
          {} as any,
          productos,
          pedidos,
          { obtenerResumenPorLive: () => of({}) } as any,
          {} as any,
          { detectChanges: vi.fn() } as unknown as ChangeDetectorRef,
        ),
    );
    c.liveActivo = { _id: 'live1', estado: 'activo' };
    c.pedido.clienteId = 'c1';
    c.pedido.observaciones = 'Entrega mañana';
    c.pedido.estadoPago = 'pagado';
  });

  it('selecciona, quita y sustituye sin perder comprador, pago ni nota ni escribir inventario', () => {
    c.seleccionarProducto(pieza);
    expect(c.calcularTotal(c.pedido)).toBe(200);
    c.seleccionarProducto(null);
    expect(c.calcularTotal(c.pedido)).toBe(0);
    expect(c.pedido.producto).toBe('');
    expect(c.productoSeleccionadoId).toBe('');
    c.seleccionarProducto({ ...pieza, _id: 'p2', precio: 350 });
    expect(c.pedido.clienteId).toBe('c1');
    expect(c.pedido.estadoPago).toBe('pagado');
    expect(c.pedido.observaciones).toBe('Entrega mañana');
    expect(c.calcularTotal(c.pedido)).toBe(350);
    expect(productos.crearProducto).not.toHaveBeenCalled();
    expect(pedidos.crearPedido).not.toHaveBeenCalled();
  });

  it('cancela el modal sin cambios ni escrituras', () => {
    c.seleccionarProducto(pieza);
    c.abrirNuevoArticulo();
    c.nuevoArticulo.nombre = 'Cancelado';
    c.cerrarNuevoArticulo();
    expect(c.articuloSeleccionado).toBe(pieza);
    expect(c.pedido.clienteId).toBe('c1');
    expect(productos.crearProducto).not.toHaveBeenCalled();
  });

  it('guarda y selecciona automáticamente sin crear pedido', () => {
    c.abrirNuevoArticulo();
    c.nuevoArticulo.nombre = 'Blusa';
    c.guardarNuevoArticulo();
    expect(c.creandoArticulo).toBe(false);
    expect(c.articuloSeleccionado).toBe(pieza);
    expect(c.pedido.clienteId).toBe('c1');
    expect(c.pedido.observaciones).toBe('Entrega mañana');
    expect(pedidos.crearPedido).not.toHaveBeenCalled();
  });

  it('impide doble clic de artículo y conserva el modal en error', () => {
    const response = new Subject();
    productos.crearProducto.mockReturnValue(response);
    c.abrirNuevoArticulo();
    c.nuevoArticulo.nombre = 'Blusa';
    c.guardarNuevoArticulo();
    c.guardarNuevoArticulo();
    c.cerrarNuevoArticulo();
    expect(productos.crearProducto).toHaveBeenCalledTimes(1);
    expect(c.creandoArticulo).toBe(true);
    response.error({ error: { mensaje: 'Código duplicado' } });
    expect(c.errorArticulo).toBe('Código duplicado');
    expect(c.guardandoArticulo).toBe(false);
    productos.crearProducto.mockReturnValue(new Subject());
    c.guardarNuevoArticulo();
    expect(productos.crearProducto.mock.calls[1][1]).toBe(productos.crearProducto.mock.calls[0][1]);
    expect(productos.crearProducto.mock.calls[0][1]).toMatch(/^[a-f0-9-]{36}$/);
  });

  it('no selecciona productos nuevos inactivos', () => {
    productos.crearProducto.mockReturnValue(of({ ...pieza, estado: 'inactivo' }));
    c.abrirNuevoArticulo();
    c.nuevoArticulo.nombre = 'Oculto';
    c.guardarNuevoArticulo();
    expect(c.articuloSeleccionado).toBeNull();
  });

  it('requiere artículo y valida cantidad y precio antes de enviar', () => {
    c.guardarPedido();
    expect(pedidos.crearPedido).not.toHaveBeenCalled();
    c.seleccionarProducto(pieza);
    c.pedido.cantidad = 2;
    c.guardarPedido();
    expect(pedidos.crearPedido).not.toHaveBeenCalled();
    c.pedido.cantidad = 1;
    c.pedido.precio = Infinity;
    c.guardarPedido();
    expect(pedidos.crearPedido).not.toHaveBeenCalled();
  });

  it('bloquea doble clic de pedido y reutiliza cliente rápido tras conflicto de disponibilidad', () => {
    const response = new Subject();
    pedidos.crearPedido.mockReturnValue(response);
    c.modoCliente = 'nuevo';
    c.clienteRapido.nombre = 'Ana';
    c.seleccionarProducto(pieza);
    c.guardarPedido();
    c.guardarPedido();
    expect(clientes.crearCliente).toHaveBeenCalledTimes(1);
    expect(pedidos.crearPedido).toHaveBeenCalledTimes(1);
    response.error({ error: { mensaje: 'La pieza no esta disponible' } });
    expect(c.error).toContain('La pieza no esta disponible');
    expect(c.pedido.clienteId).toBe('c1');
    c.seleccionarProducto({ ...pieza, _id: 'p2' });
    pedidos.crearPedido.mockReturnValue(new Subject());
    c.guardarPedido();
    expect(clientes.crearCliente).toHaveBeenCalledTimes(1);
    expect(pedidos.crearPedido).toHaveBeenCalledTimes(2);
  });
});

describe('Prevención de envíos duplicados en LIVE', () => {
  beforeEach(() => TestBed.configureTestingModule({ imports: [LiveActivo], providers: [provideHttpClient(), provideRouter([])] }));
  it('envía un solo pedido mientras la respuesta está pendiente', () => {
    const comp = TestBed.createComponent(LiveActivo).componentInstance;
    const request = new Subject<any>();
    const crear = vi.spyOn(TestBed.inject(PedidoService), 'crearPedido').mockReturnValue(request);
    comp.liveActivo = { _id: 'live', estado: 'activo' };
    comp.pedido.clienteId = '507f1f77bcf86cd799439201'; comp.pedido.producto = 'Blusa'; comp.pedido.precio = 200;
    comp.seleccionarProducto({ _id: 'p1', nombre: 'Blusa', codigo: 'B1', precio: 200, estado: 'activo' });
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
    comp.seleccionarProducto({ _id: 'p1', nombre: 'Blusa', codigo: 'B1', precio: 200, estado: 'activo' });
    comp.guardarPedido(); comp.guardarPedido();
    expect(crear).toHaveBeenCalledTimes(1);
  });
});
