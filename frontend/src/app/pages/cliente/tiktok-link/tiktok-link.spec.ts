import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { TikTokLink } from './tiktok-link';
import { AuthService } from '../../../services/auth.service';
import { TikTokLoginService } from '../../../services/tiktok-login.service';
describe('TK-01 vinculación de comprador local',()=>{
  let user:any,service:any;
  beforeEach(()=>{user={rol:'cliente',roles:['cliente'],emailVerifiedAt:'2026-12-05',authenticationMode:'local'};
    service={status:()=>of({enabled:true,linkingEnabled:true}),link:vi.fn(()=>Promise.resolve())};
    TestBed.configureTestingModule({imports:[TikTokLink],providers:[provideRouter([]),{provide:AuthService,useValue:{obtenerPerfil:()=>of(user)}},{provide:TikTokLoginService,useValue:service}]});});
  it('reutiliza OAuth seguro, exige contraseña y consentimiento, y los borra al finalizar',async()=>{
    const f=TestBed.createComponent(TikTokLink),c=f.componentInstance;await c.cargar();
    await c.vincular();expect(service.link).not.toHaveBeenCalled();
    c.password='local-password';c.autorizar=true;await c.vincular();
    expect(service.link).toHaveBeenCalledWith('local-password',true);expect(c.password).toBe('');expect(c.autorizar).toBe(false);
  });
  it('permite vincular al vendedor local verificado y regresa a su perfil',async()=>{
    user={...user,rol:'vendedor',roles:['vendedor']};const f=TestBed.createComponent(TikTokLink),c=f.componentInstance;await c.cargar();
    expect(c.disponible()).toBe(true);expect(c.perfil()).toBe('/perfil-vendedor');
    c.password='seller-password';c.autorizar=true;await c.vincular();expect(service.link).toHaveBeenCalledWith('seller-password',true);
  });
  for(const change of [{rol:'admin',roles:['admin']},{rol:'cliente',roles:['cliente','vendedor']},{authenticationMode:'external'},{emailVerifiedAt:null}])
    it('no ofrece vinculación incompatible: '+JSON.stringify(change),async()=>{
      user={...user,...change};const c=TestBed.createComponent(TikTokLink).componentInstance;await c.cargar();
      c.password='local-password';c.autorizar=true;await c.vincular();expect(c.disponible()).toBe(false);expect(service.link).not.toHaveBeenCalled();
    });
});
