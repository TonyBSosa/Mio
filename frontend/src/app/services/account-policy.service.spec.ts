import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { AccountPolicyService } from './account-policy.service';
import { environment } from '../../environments/environment';

describe('Política de roles', () => {
  let service: AccountPolicyService, http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});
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
  it('falla cerrado si la API no está disponible',()=>{
    service.enabled.set(true);service.load().subscribe();
    http.expectOne(`${environment.apiUrl}/auth/role-policy`).flush({}, {status:503,statusText:'Unavailable'});
    expect(service.enabled()).toBe(false);
  });
});
