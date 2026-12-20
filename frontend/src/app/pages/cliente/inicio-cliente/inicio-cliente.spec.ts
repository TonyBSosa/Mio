import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { AuthService } from '../../../services/auth.service';
import { ExplorarPublicoService } from '../../../services/explorar-publico.service';
import { InicioCliente } from './inicio-cliente';

describe('InicioCliente', () => {
  const crearMocks = () => {
    const authService = {
      getUsuario: vi.fn().mockReturnValue({ _id: 'buyer-1', nombre: 'Ana', rol: 'cliente' }),
      logout: vi.fn(),
    };
    const explorarPublicoService = {
      listarVendedores: vi.fn().mockReturnValue(
        of([
          {
            vendedorId: 'seller-1',
            nombrePublico: 'Bazar Tegus',
            descripcion: 'Ropa casual y accesorios en vivo.',
            tiktok: '@bazartegus',
          },
          {
            vendedorId: 'seller-2',
            nombrePublico: 'Café Copán',
            descripcion: '',
            instagram: '@cafecopan',
          },
        ])
      ),
      listarEventos: vi.fn().mockReturnValue(
        of([
          {
            _id: 'live-1',
            nombre: 'Estreno de temporada',
            descripcion: 'Prendas seleccionadas en directo',
            fecha: '2026-12-14T19:00:00.000Z',
            estado: 'activo',
            vendedorId: 'seller-1',
            nombrePublico: 'Bazar Tegus',
          },
          {
            _id: 'live-2',
            nombre: 'Cata de fin de semana',
            descripcion: 'Tueste reciente',
            fecha: '2026-12-15T20:00:00.000Z',
            estado: 'programado',
            vendedorId: 'seller-2',
            nombrePublico: 'Café Copán',
          },
        ])
      ),
      buscar: vi.fn().mockReturnValue(of({ vendedores: [], eventos: [] })),
    };

    return { authService, explorarPublicoService };
  };

  it('muestra tiendas, transmisiones en vivo y próximas sin inventar canales', async () => {
    const { authService, explorarPublicoService } = crearMocks();

    await TestBed.configureTestingModule({
      imports: [InicioCliente],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authService },
        { provide: ExplorarPublicoService, useValue: explorarPublicoService },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(InicioCliente);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Explora tiendas y transmisiones');
    expect(compiled.textContent).toContain('Bazar Tegus');
    expect(compiled.textContent).toContain('Café Copán');
    expect(compiled.textContent).toContain('Estreno de temporada');
    expect(compiled.textContent).toContain('Cata de fin de semana');
    expect(compiled.textContent).toContain('TikTok');
    expect(compiled.textContent).toContain('Instagram');
  });

  it('ejecuta búsqueda y muestra estado vacío recuperable cuando no hay resultados', async () => {
    const { authService, explorarPublicoService } = crearMocks();

    await TestBed.configureTestingModule({
      imports: [InicioCliente],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authService },
        { provide: ExplorarPublicoService, useValue: explorarPublicoService },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(InicioCliente);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.textoBusqueda = 'inexistente';
    component.ejecutarBusqueda();
    fixture.detectChanges();

    expect(explorarPublicoService.buscar).toHaveBeenCalledWith('inexistente');
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('No encontramos coincidencias para «inexistente»');

    component.limpiarBusqueda();
    fixture.detectChanges();
    expect(explorarPublicoService.listarVendedores).toHaveBeenCalledTimes(2);
  });

  it('muestra estado de error cuando falla la carga pública', async () => {
    const { authService, explorarPublicoService } = crearMocks();
    explorarPublicoService.listarVendedores.mockReturnValue(
      throwError(() => ({ error: { mensaje: 'Servicio no disponible' } }))
    );

    await TestBed.configureTestingModule({
      imports: [InicioCliente],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authService },
        { provide: ExplorarPublicoService, useValue: explorarPublicoService },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(InicioCliente);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('[role="alert"]')?.textContent).toContain('Servicio no disponible');
  });
});
