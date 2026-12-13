import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';
import { Productos } from './productos';
import { ProductoService } from '../../services/producto.service';

describe('Prevención de operaciones duplicadas del catálogo', () => {
  beforeEach(() => TestBed.configureTestingModule({ imports: [Productos], providers: [provideHttpClient(), provideRouter([])] }));
  it.each(['crear', 'editar', 'eliminar', 'estado'])('serializa %s y permite reintentar después de un error', (accion) => {
    const fixture = TestBed.createComponent(Productos);
    const comp = fixture.componentInstance;
    const service = TestBed.inject(ProductoService);
    const request = new Subject<any>();
    const method = { crear: 'crearProducto', editar: 'actualizarProducto', eliminar: 'eliminarProducto', estado: 'cambiarEstado' }[accion] as keyof ProductoService;
    const spy = vi.spyOn(service, method).mockReturnValue(request);
    comp.producto.nombre = 'Blusa'; comp.producto.precio = 200;
    comp.editando = accion === 'editar'; comp.productoEditandoId = 'pieza';
    const enviar = () => accion === 'eliminar' ? comp.eliminarProducto('pieza') : accion === 'estado' ? comp.cambiarEstado({_id: 'pieza'}, 'inactivo') : comp.guardarProducto();
    enviar(); enviar();
    expect(spy).toHaveBeenCalledTimes(1);
    expect(comp.cargando).toBe(true);
    request.error({ error: { mensaje: 'No se pudo guardar. Inténtalo de nuevo.' } });
    expect(comp.cargando).toBe(false);
    expect(comp.error).toContain('Inténtalo de nuevo');
    spy.mockReturnValue(new Subject<any>());
    enviar();
    expect(spy).toHaveBeenCalledTimes(2);
  });
});
