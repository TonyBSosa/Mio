import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { firstValueFrom, isObservable, of } from 'rxjs';
import { accesoCuenta } from './acceso-cuenta';
import { AuthService } from './services/auth.service';
import { AccountPolicyService } from './services/account-policy.service';

describe('Acceso directo a cuenta',()=>{
  for(const [role,path] of [['vendedor','/dashboard'],['cliente','/cliente/inicio'],['admin','/admin/usuarios']]) {
    it(`apagado devuelve ${role} a su espacio`,async()=>{
      TestBed.configureTestingModule({providers:[provideRouter([]),{provide:AuthService,useValue:{getRol:()=>role}},
        {provide:AccountPolicyService,useValue:{load:()=>of(false)}}]});
      const result=TestBed.runInInjectionContext(()=>accesoCuenta({} as ActivatedRouteSnapshot,{} as RouterStateSnapshot));
      const value=isObservable(result)?await firstValueFrom(result):await result;
      expect(TestBed.inject(Router).serializeUrl(value as any)).toBe(path);
    });
  }
  it('permite reactivar la pantalla existente',async()=>{
    TestBed.configureTestingModule({providers:[provideRouter([]),{provide:AuthService,useValue:{getRol:()=> 'cliente'}},
      {provide:AccountPolicyService,useValue:{load:()=>of(true)}}]});
    const result=TestBed.runInInjectionContext(()=>accesoCuenta({} as ActivatedRouteSnapshot,{} as RouterStateSnapshot));
    expect(isObservable(result)?await firstValueFrom(result):await result).toBe(true);
  });
});
