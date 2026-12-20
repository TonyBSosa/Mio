import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideHttpClient } from '@angular/common/http';
import { of, Subject, throwError } from 'rxjs';
import { App } from '../../app';
import { AccountPolicyService } from '../../services/account-policy.service';
import { routes } from '../../app.routes';
import { AuthService } from '../../services/auth.service';
import { ExplorarPublicoService } from '../../services/explorar-publico.service';
import { CatalogoPublicoService } from '../../services/catalogo-publico.service';
import { TikTokLoginService } from '../../services/tiktok-login.service';
import { BuyerLiveLinkService } from '../../services/buyer-live-link.service';
import { DeseosService } from '../../services/deseos.service';
import { SolicitudApartadoService } from '../../services/solicitud-apartado.service';
import { CarritoService } from '../../services/carrito.service';
import { Tiendas } from './tiendas';
import { CatalogoPublico } from '../catalogo-publico/catalogo-publico';
@Component({ template: 'Acceso privado', standalone: true })
class LoginDummy {}

describe('Rutas públicas de tiendas y vitrinas', () => {
  const id = '507f1f77bcf86cd799439101';
  let role: string | null, api: any, auth: any;
  beforeEach(() => {
    role = null;
    auth = {
      estaAutenticado: () => !!role,
      getRol: () => role,
      getUsuario: () => ({ _id: id }),
      getToken: () => null,
    };
    api = {
      listarVendedores: vi.fn(() =>
        of([{ vendedorId: id, nombrePublico: 'Tienda pública', descripcion: '' }]),
      ),
      listarEventos: vi.fn(() => of([])),
      buscar: vi.fn(() => of({ vendedores: [], eventos: [] })),
    };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideRouter(
          routes.map((r) => (r.path === 'login' ? { path: 'login', component: LoginDummy } : r)),
        ),
        { provide: AuthService, useValue: auth },
        { provide: ExplorarPublicoService, useValue: api },
        {
          provide: CatalogoPublicoService,
          useValue: {
            obtenerCatalogo: () =>
              of({ perfil: { nombrePublico: 'Tienda pública' }, productos: [], lives: [] }),
          },
        },
        { provide: TikTokLoginService, useValue: { status: () => of({ enabled: false }) } },
        {
          provide: BuyerLiveLinkService,
          useValue: { state: () => of({ available: false, linked: false }) },
        },
        { provide: DeseosService, useValue: { listar: () => of({ productoIds: [] }) } },
        { provide: SolicitudApartadoService, useValue: { listar: () => of([]) } },
        { provide: CarritoService, useValue: { consultar: () => of({ vendedores: [] }) } },
      ],
    });
  });
  it('mantiene un único landmark principal al integrarse con el shell real', async () => {
    Object.assign(auth, {
      iniciarVigilanciaSesion: vi.fn(),
      cancelarTemporizadorExpiracion: vi.fn(),
      verificarSesionActiva: () => false,
    });
    TestBed.configureTestingModule({ imports: [App] });
    TestBed.overrideProvider(AccountPolicyService, {
      useValue: { enabled: signal(false), load: () => of(false) },
    });
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await TestBed.inject(Router).navigateByUrl('/tiendas');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('main').length).toBe(1);
    expect(fixture.nativeElement.querySelector('main main')).toBeNull();
    expect(fixture.nativeElement.querySelector('h1')?.textContent).toContain('Explora tiendas');
  });
  it.each([null, 'cliente', 'vendedor'])(
    'abre /tiendas directamente con rol %s y navega a vitrina pública',
    async (rol) => {
      role = rol;
      const h = await RouterTestingHarness.create();
      await h.navigateByUrl('/tiendas', Tiendas);
      expect(TestBed.inject(Router).url).toBe('/tiendas');
      expect(h.routeNativeElement?.textContent).toContain('Tienda pública');
      expect(h.routeNativeElement?.querySelector('a[href="/catalogo/' + id + '"]')).toBeTruthy();
      await h.navigateByUrl('/catalogo/' + id, CatalogoPublico);
      expect(TestBed.inject(Router).url).toBe('/catalogo/' + id);
      expect(document.title).toBe('Vitrina pública | MIO');
    },
  );
  it.each([null, 'vendedor'])('conserva /cliente/inicio protegida frente a %s', async (rol) => {
    role = rol;
    const h = await RouterTestingHarness.create();
    await h.navigateByUrl('/cliente/inicio');
    expect(TestBed.inject(Router).url).toBe('/login');
  });
  it('el comprador conserva su inicio privado', async () => {
    role = 'cliente';
    const h = await RouterTestingHarness.create();
    await h.navigateByUrl('/cliente/inicio');
    expect(TestBed.inject(Router).url).toBe('/cliente/inicio');
  });
  it('espera ambas consultas y cancela resultados antiguos al buscar', () => {
    const stores = new Subject<any>(),
      events = new Subject<any>();
    api.listarVendedores.mockReturnValue(stores);
    api.listarEventos.mockReturnValue(events);
    const f = TestBed.createComponent(Tiendas);
    f.detectChanges();
    const c = f.componentInstance;
    stores.next([]);
    stores.complete();
    expect(c.cargando).toBe(true);
    c.textoBusqueda = 'Comercio';
    c.ejecutarBusqueda();
    expect(api.buscar).toHaveBeenCalledWith('Comercio');
    events.next([{ _id: 'antiguo', estado: 'activo' }]);
    events.complete();
    expect(c.eventos).toEqual([]);
    expect(c.cargando).toBe(false);
  });
  it('maneja búsqueda excesiva y fallo sin inventar resultados', () => {
    const f = TestBed.createComponent(Tiendas);
    f.detectChanges();
    const c = f.componentInstance;
    c.textoBusqueda = 'x'.repeat(121);
    c.ejecutarBusqueda();
    expect(c.error).toContain('120');
    expect(api.buscar).not.toHaveBeenCalled();
    api.buscar.mockReturnValue(throwError(() => new Error('red')));
    c.textoBusqueda = 'Tienda';
    c.ejecutarBusqueda();
    expect(c.vendedores).toEqual([]);
    expect(c.error).toContain('Reintenta');
  });
});
