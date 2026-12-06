import { TikTokLoginService } from '../../services/tiktok-login.service';
import { of as oauthOf } from 'rxjs';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { Login } from './login';
import { AuthService } from '../../services/auth.service';
describe('Retorno seguro a compras desde login convencional',()=>{
  let target:string,auth:any;
  beforeEach(()=>{
    target='/catalogo/507f1f77bcf86cd799439101?compras=1';
    auth={estaAutenticado:()=>true,getRol:()=> 'cliente',redirigirPorRol:vi.fn()};
    TestBed.configureTestingModule({imports:[Login],providers:[{provide:TikTokLoginService,useValue:{status:()=>oauthOf({enabled:false})}},provideRouter([]),{provide:AuthService,useValue:auth},{provide:ActivatedRoute,useValue:{snapshot:{get queryParamMap(){return convertToParamMap({volver:target});}}}}]});
  });
  it('regresa al catálogo y abre compras únicamente para la cuenta autenticada',()=>{
    const router=TestBed.inject(Router),navigate=vi.spyOn(router,'navigateByUrl').mockResolvedValue(true);
    const f=TestBed.createComponent(Login);f.detectChanges();expect(navigate).toHaveBeenCalledWith(target);expect(auth.redirigirPorRol).not.toHaveBeenCalled();
  });
  it('rechaza destinos externos y parámetros adicionales',()=>{
    target='/catalogo/507f1f77bcf86cd799439101?compras=1&username=ajeno';
    const router=TestBed.inject(Router),navigate=vi.spyOn(router,'navigateByUrl').mockResolvedValue(true);
    const f=TestBed.createComponent(Login);f.detectChanges();expect(navigate).not.toHaveBeenCalled();expect(auth.redirigirPorRol).toHaveBeenCalledOnce();
  });
});
