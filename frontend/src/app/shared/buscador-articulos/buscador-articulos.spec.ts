import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { BuscadorArticulos } from './buscador-articulos';
import { ProductoService } from '../../services/producto.service';

describe('Búsqueda de artículos de Cabina', () => {
  const pieza = { _id: 'p1', nombre: 'Blusa', codigo: 'BLUSA-1', precio: 200 };
  let api: {
    buscarDisponibles: ReturnType<typeof vi.fn>;
    categoriasDisponibles: ReturnType<typeof vi.fn>;
  };
  beforeEach(() => {
    api = {
      categoriasDisponibles: vi
        .fn()
        .mockReturnValue(of({ categorias: ['Ropa deportiva', 'Calzado'] })),
      buscarDisponibles: vi
        .fn()
        .mockReturnValue(of({ articulos: [pieza], hayMas: true, pagina: 1 })),
    };
    TestBed.configureTestingModule({ providers: [{ provide: ProductoService, useValue: api }] });
  });
  afterEach(() => vi.useRealTimers());

  it('reemplaza los resultados al avanzar y conserva solo la página actual', () => {
    const fixture = TestBed.createComponent(BuscadorArticulos);
    fixture.detectChanges();
    expect(api.buscarDisponibles).toHaveBeenCalledWith('', 1, '');
    api.buscarDisponibles.mockReturnValue(
      of({ articulos: [{ ...pieza, _id: 'p2' }], hayMas: false, pagina: 2 }),
    );
    fixture.componentInstance.cambiarPagina(1);
    expect(api.buscarDisponibles).toHaveBeenLastCalledWith('', 2, '');
    expect(fixture.componentInstance.articulos.map((p) => p._id)).toEqual(['p2']);
    expect(fixture.componentInstance.hayMas).toBe(false);
  });

  it('espera 300 ms, cancela solicitudes viejas e ignora sus resultados', () => {
    vi.useFakeTimers();
    const viejo = new Subject<any>();
    api.buscarDisponibles.mockReturnValueOnce(viejo);
    const fixture = TestBed.createComponent(BuscadorArticulos);
    fixture.detectChanges();
    const c = fixture.componentInstance;
    c.buscar('bl');
    c.buscar('blusa');
    viejo.next({ articulos: [{ _id: 'viejo' }], hayMas: false, pagina: 1 });
    expect(c.articulos).toEqual([]);
    vi.advanceTimersByTime(299);
    expect(api.buscarDisponibles).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    expect(api.buscarDisponibles).toHaveBeenLastCalledWith('blusa', 1, '');
    expect(c.articulos).toEqual([pieza]);
    fixture.destroy();
  });

  it('selecciona con flecha y Enter; Escape cierra sin enviar el pedido', () => {
    const fixture = TestBed.createComponent(BuscadorArticulos);
    fixture.detectChanges();
    const selected = vi.fn();
    fixture.componentInstance.seleccionado.subscribe(selected);
    const input: HTMLInputElement = fixture.nativeElement.querySelector('input');
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
    );
    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    input.dispatchEvent(enter);
    expect(enter.defaultPrevented).toBe(true);
    expect(selected).toHaveBeenCalledWith(pieza);
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(fixture.componentInstance.abierto).toBe(false);
  });

  it('presenta error recuperable y ausencia de resultados', () => {
    api.buscarDisponibles.mockReturnValueOnce(throwError(() => new Error('red')));
    const fixture = TestBed.createComponent(BuscadorArticulos);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain(
      'No se pudieron',
    );
    api.buscarDisponibles.mockReturnValue(of({ articulos: [], hayMas: false, pagina: 1 }));
    fixture.componentInstance.cargarPagina();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No hay artículos disponibles');
    expect(fixture.componentInstance.error).toBe('');
  });

  it('cancela el debounce al destruirse', () => {
    vi.useFakeTimers();
    const fixture = TestBed.createComponent(BuscadorArticulos);
    fixture.detectChanges();
    fixture.componentInstance.buscar('pendiente');
    fixture.destroy();
    vi.advanceTimersByTime(1000);
    expect(api.buscarDisponibles).toHaveBeenCalledTimes(1);
  });
  it('recorre 100 artículos sin acumular filas y bloquea los extremos', () => {
    const items = Array.from({ length: 100 }, (_, i) => ({ ...pieza, _id: 'p' + i }));
    api.buscarDisponibles.mockImplementation((_q, pagina) =>
      of({ articulos: items.slice((pagina - 1) * 5, pagina * 5), pagina, hayMas: pagina < 20 }),
    );
    const f = TestBed.createComponent(BuscadorArticulos);
    f.detectChanges();
    const c = f.componentInstance;
    c.cambiarPagina(-1);
    expect(api.buscarDisponibles).toHaveBeenCalledTimes(1);
    for (let pagina = 2; pagina <= 20; pagina++) {
      c.cambiarPagina(1);
      expect(c.pagina).toBe(pagina);
      expect(c.articulos.length).toBe(5);
    }
    f.detectChanges();
    expect(f.nativeElement.querySelectorAll('[role=option]').length).toBe(5);
    const siguiente = f.nativeElement.querySelector(
      '[aria-label="Página siguiente"]',
    ) as HTMLButtonElement;
    expect(siguiente.disabled).toBe(true);
    c.cambiarPagina(1);
    expect(api.buscarDisponibles).toHaveBeenCalledTimes(20);
    c.cambiarPagina(-1);
    expect(c.pagina).toBe(19);
    expect(c.articulos[0]._id).toBe('p90');
  });

  it('combina categoría con texto y vuelve a página uno al cambiar un filtro', () => {
    api.buscarDisponibles.mockImplementation((_q, pagina) =>
      of({ articulos: [pieza], pagina, hayMas: true }),
    );
    const f = TestBed.createComponent(BuscadorArticulos);
    f.detectChanges();
    const c = f.componentInstance;
    c.buscar('blusa', false);
    c.cambiarPagina(1);
    c.cambiarPagina(1);
    expect(c.pagina).toBe(3);
    c.cambiarCategoria('Ropa deportiva');
    expect(api.buscarDisponibles).toHaveBeenLastCalledWith('blusa', 1, 'Ropa deportiva');
    expect(c.pagina).toBe(1);
    c.buscar('camisa', false);
    expect(api.buscarDisponibles).toHaveBeenLastCalledWith('camisa', 1, 'Ropa deportiva');
    c.cambiarCategoria('');
    expect(api.buscarDisponibles).toHaveBeenLastCalledWith('camisa', 1, '');
  });

  it('reintenta la página fallida sin saltar otra página', () => {
    const f = TestBed.createComponent(BuscadorArticulos);
    f.detectChanges();
    const c = f.componentInstance;
    api.buscarDisponibles.mockReturnValueOnce(throwError(() => new Error('red')));
    c.cambiarPagina(1);
    expect(c.error).toBeTruthy();
    expect(c.articulos).toEqual([]);
    api.buscarDisponibles.mockReturnValueOnce(of({ articulos: [pieza], pagina: 2, hayMas: false }));
    c.cargarPagina();
    expect(api.buscarDisponibles).toHaveBeenLastCalledWith('', 2, '');
    expect(c.pagina).toBe(2);
  });

  it('descarta la página vieja al cambiar de categoría y recupera errores de categorías', () => {
    api.categoriasDisponibles.mockReturnValueOnce(throwError(() => new Error('red')));
    const f = TestBed.createComponent(BuscadorArticulos);
    f.detectChanges();
    const c = f.componentInstance;
    expect(c.errorCategorias).toBeTruthy();
    c.cargarCategorias();
    expect(c.categorias).toContain('Calzado');
    const vieja = new Subject<any>();
    api.buscarDisponibles.mockReturnValueOnce(vieja);
    c.cambiarPagina(1);
    c.cambiarCategoria('Calzado');
    vieja.next({ articulos: [{ ...pieza, _id: 'vieja' }], pagina: 2, hayMas: true });
    expect(c.articulos).toEqual([pieza]);
    expect(c.pagina).toBe(1);
    expect(c.errorCategorias).toBe('');
  });
  it('filtra al escribir cam desde el campo compacto sin pulsar otro botón', () => {
    vi.useFakeTimers();
    const f = TestBed.createComponent(BuscadorArticulos);
    f.detectChanges();
    const input: HTMLInputElement = f.nativeElement.querySelector('#buscar-articulo-live');
    input.value = 'cam';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    vi.advanceTimersByTime(300);
    expect(api.buscarDisponibles).toHaveBeenLastCalledWith('cam', 1, '');
    f.detectChanges();
    expect(f.nativeElement.querySelector('[aria-label="Página anterior"]')).toBeTruthy();
    expect(f.nativeElement.querySelector('[aria-label="Página siguiente"]')).toBeTruthy();
    f.destroy();
  });
});
