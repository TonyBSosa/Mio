import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { AuthService } from './auth.service';
@Component({ template: 'Ruta', standalone: true })
class Ruta {}

describe('Sesión vencida en exploración pública', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([
          { path: 'tiendas', component: Ruta },
          { path: 'cliente/inicio', component: Ruta },
          { path: 'login', component: Ruta },
        ]),
      ],
    });
  });
  afterEach(() => {
    TestBed.inject(AuthService).cancelarTemporizadorExpiracion();
    localStorage.clear();
  });
  it('limpia una sesión vencida sin expulsar de /tiendas', async () => {
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/tiendas');
    localStorage.setItem('token', 'fixture.' + btoa(JSON.stringify({ exp: 1 })) + '.fixture');
    const navigate = vi.spyOn(router, 'navigate');
    const auth = TestBed.inject(AuthService);
    auth.iniciarVigilanciaSesion();
    expect(auth.getToken()).toBeNull();
    expect(navigate).not.toHaveBeenCalled();
    expect(router.url).toBe('/tiendas');
  });
});
