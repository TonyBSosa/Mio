import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PwaService } from './pwa.service';
import { networkStateInterceptor } from './network-state.interceptor';
import { environment } from '../../environments/environment';

describe('Conexión real de la API sin depender solo de navigator.onLine', () => {
  let pwa: {sinConexion: ReturnType<typeof vi.fn>};
  beforeEach(() => {
    pwa={sinConexion:vi.fn()};
    TestBed.configureTestingModule({providers:[provideHttpClient(withInterceptors([networkStateInterceptor])),provideHttpClientTesting(),{provide:PwaService,useValue:pwa}]});
  });
  afterEach(()=>TestBed.inject(HttpTestingController).verify());
  it.each([0,504])('bloquea datos comerciales cuando falla la red con estado %s y conserva el error', status => {
    const error=vi.fn();TestBed.inject(HttpClient).get(environment.apiUrl+'/pedidos').subscribe({error});
    TestBed.inject(HttpTestingController).expectOne(environment.apiUrl+'/pedidos').flush('',{status,statusText:'Gateway Timeout'});
    expect(pwa.sinConexion).toHaveBeenCalledOnce();expect(error).toHaveBeenCalledOnce();
  });
  it.each([401,422,503])('no confunde el estado HTTP %s con una desconexión', status => {
    TestBed.inject(HttpClient).get(environment.apiUrl+'/pedidos').subscribe({error:()=>{}});
    TestBed.inject(HttpTestingController).expectOne(environment.apiUrl+'/pedidos').flush('',{status,statusText:'Error'});
    expect(pwa.sinConexion).not.toHaveBeenCalled();
  });
  it('no transforma un error de un proveedor ajeno en un estado global de MIO', () => {
    TestBed.inject(HttpClient).get('https://ejemplo.invalid/recurso').subscribe({error:()=>{}});
    TestBed.inject(HttpTestingController).expectOne('https://ejemplo.invalid/recurso').flush('',{status:504,statusText:'Timeout'});
    expect(pwa.sinConexion).not.toHaveBeenCalled();
  });
});
