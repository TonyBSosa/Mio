import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { TikTokLogin } from './tiktok-login';
import { TikTokLoginService } from '../../services/tiktok-login.service';
import { AuthService } from '../../services/auth.service';
describe('TK-01 botón de login',()=>{
  let service:any,auth:any;
  beforeEach(()=>{service={status:()=>of({enabled:true}),login:vi.fn(()=>Promise.resolve(''))};auth={redirigirPorRol:vi.fn()};
    TestBed.configureTestingModule({imports:[TikTokLogin],providers:[provideRouter([]),{provide:TikTokLoginService,useValue:service},{provide:AuthService,useValue:auth}]});});
  it('sin términos no inicia OAuth; consentimiento explícito viaja al begin del servicio',async()=>{
    const f=TestBed.createComponent(TikTokLogin),c=f.componentInstance;f.detectChanges();
    await c.login();expect(service.login).not.toHaveBeenCalled();
    c.aceptar=true;await c.login();
    expect(service.login).toHaveBeenCalledWith('',undefined,expect.objectContaining({terminosAceptados:true}));expect(auth.redirigirPorRol).toHaveBeenCalled();
  });
  it('fuera de staging el botón permanece deshabilitado sin abrir popup',async()=>{
    service.status=()=>of({enabled:false});const f=TestBed.createComponent(TikTokLogin),c=f.componentInstance;f.detectChanges();
    c.aceptar=true;await c.login();expect(service.login).not.toHaveBeenCalled();expect(f.nativeElement.querySelector('button').disabled).toBe(true);
  });
  it('conserva la etiqueta de login y permite ocultar la opción de registro deshabilitada',()=>{
    const f=TestBed.createComponent(TikTokLogin);f.detectChanges();
    expect(f.nativeElement.querySelector('button').textContent).toContain('Continuar con TikTok');
    f.componentRef.setInput('label','Registrarse con TikTok');f.detectChanges();
    expect(f.nativeElement.querySelector('button').textContent).toContain('Registrarse con TikTok');
    f.componentInstance.enabled=false;f.componentRef.setInput('hideWhenDisabled',true);f.detectChanges();
    expect(f.nativeElement.querySelector('button')).toBeNull();
  });
});
