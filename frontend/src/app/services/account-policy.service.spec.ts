import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { AccountPolicyService } from './account-policy.service';
import { environment } from '../../environments/environment';

import { networkStateInterceptor } from './network-state.interceptor';
import { PwaService } from './pwa.service';

describe('Política de roles', () => {
  let service: AccountPolicyService, http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({providers:[provideHttpClient(withInterceptors([networkStateInterceptor])),provideHttpClientTesting(),{provide:PwaService,useValue:{sinConexion:vi.fn()}}]});
    service=TestBed.inject(AccountPolicyService);http=TestBed.inject(HttpTestingController);
  });
  afterEach(()=>http.verify());
  it('oculta por defecto y solo habilita con autorización explícita del servidor',()=>{
    expect(service.enabled()).toBe(false);
    service.load().subscribe();http.expectOne(`${environment.apiUrl}/auth/role-policy`).flush({enabled:true});
    expect(service.enabled()).toBe(true);
    service.load().subscribe();http.expectOne(`${environment.apiUrl}/auth/role-policy`).flush({enabled:false});
    expect(service.enabled()).toBe(false);
  });
  it.each([0,504])('falla cerrado sin ocultar el sitio por consulta opcional (%s)',status=>{
    service.enabled.set(true);service.load().subscribe();
    http.expectOne(environment.apiUrl+'/auth/role-policy').flush({}, {status,statusText:'Timeout'});
    expect(service.enabled()).toBe(false);expect(TestBed.inject(PwaService).sinConexion).not.toHaveBeenCalled();
  });
  it('falla cerrado si la API no está disponible',()=>{
    service.enabled.set(true);service.load().subscribe();
    http.expectOne(`${environment.apiUrl}/auth/role-policy`).flush({}, {status:503,statusText:'Unavailable'});
    expect(service.enabled()).toBe(false);
  });
});
