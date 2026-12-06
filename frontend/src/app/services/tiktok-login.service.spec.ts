import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting,HttpTestingController } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { TikTokLoginService } from './tiktok-login.service';
import { AuthService } from './auth.service';
describe('TikTok Login',()=>{
 let service:TikTokLoginService,http:HttpTestingController,auth:any;
 beforeEach(()=>{auth={guardarSesion:vi.fn()};TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting(),provideRouter([]),{provide:AuthService,useValue:auth}]});service=TestBed.inject(TikTokLoginService);http=TestBed.inject(HttpTestingController);});
 afterEach(()=>{http.verify();vi.restoreAllMocks();});
 it('rechaza mensajes de otro origen, ventana o flujo',()=>{
 const popup={} as Window,origin='https://sandbox.test';const event={origin,source:popup,data:{type:'mio-tiktok',id:'flow'}} as unknown as MessageEvent;
 expect(service.acceptMessage(event,popup,origin,'flow')).toBe(true);
 expect(service.acceptMessage(event,popup,'https://evil.test','flow')).toBe(false);
 expect(service.acceptMessage(event,{} as Window,origin,'flow')).toBe(false);
 expect(service.acceptMessage(event,popup,origin,'other')).toBe(false);
 });
 it('combina pruebas en POST, guarda la sesión MIO y conserva el destino validado',async()=>{
 const popup={location:{href:''},closed:false,close:vi.fn()} as unknown as Window;vi.spyOn(window,'open').mockReturnValue(popup);
 const result=service.login('/catalogo/507f1f77bcf86cd799439101?compras=1');
 http.expectOne(r=>r.url.endsWith('/tiktok/begin')).flush({id:'flow',secret:'initiator',url:'https://sandbox.test/start',publicOrigin:'https://sandbox.test'});
 await Promise.resolve();await Promise.resolve();
 window.dispatchEvent(new MessageEvent('message',{origin:'https://sandbox.test',source:popup,data:{type:'mio-tiktok',id:'flow',proof:'popup-proof'}}));
 await Promise.resolve();await Promise.resolve();
 const complete=http.expectOne(r=>r.url.endsWith('/tiktok/complete'));expect(complete.request.body).toEqual({id:'flow',secret:'initiator',proof:'popup-proof'});
 complete.flush({token:'mio-session',rol:'cliente',volver:'/catalogo/507f1f77bcf86cd799439101?compras=1'});
 expect(await result).toContain('?compras=1');expect(auth.guardarSesion).toHaveBeenCalledWith({token:'mio-session',rol:'cliente'});expect(popup.close).toHaveBeenCalled();
 });
 it('explica el bloqueo del popup sin iniciar OAuth',async()=>{vi.spyOn(window,'open').mockReturnValue(null);await expect(service.login('')).rejects.toThrow('Permite la ventana');});
 it('vincula con consentimiento y sesión local sin reemplazarla por otra cuenta',async()=>{
 auth.getToken=()=> 'local-session';
 const popup={location:{href:''},closed:false,close:vi.fn()} as unknown as Window;vi.spyOn(window,'open').mockReturnValue(popup);
 const result=service.link('clave-local',true);
 const begin=http.expectOne(r=>r.url.endsWith('/tiktok/link/begin'));
 expect(begin.request.headers.get('Authorization')).toBe('Bearer local-session');
 expect(begin.request.body).toEqual({password:'clave-local',autorizar:true});
 begin.flush({id:'flow',secret:'initiator',url:'https://sandbox.test/start',publicOrigin:'https://sandbox.test'});
 await Promise.resolve();await Promise.resolve();
 window.dispatchEvent(new MessageEvent('message',{origin:'https://sandbox.test',source:popup,data:{type:'mio-tiktok',id:'flow',proof:'popup-proof'}}));
 await Promise.resolve();await Promise.resolve();
 const complete=http.expectOne(r=>r.url.endsWith('/tiktok/link/complete'));
 expect(complete.request.headers.get('Authorization')).toBe('Bearer local-session');
 expect(complete.request.body).toEqual({id:'flow',secret:'initiator',proof:'popup-proof'});
 complete.flush({linked:true});await result;
 expect(auth.guardarSesion).not.toHaveBeenCalled();expect(popup.close).toHaveBeenCalled();
 });
 it('sin consentimiento no abre popup ni envía credenciales',async()=>{
 const open=vi.spyOn(window,'open');await expect(service.link('clave',false)).rejects.toThrow('Autoriza');expect(open).not.toHaveBeenCalled();
 });

 it('autoriza perfil LIVE con la sesión actual y dos pruebas, sin sustituir la cuenta MIO',async()=>{
 auth.getToken=()=> 'seller-session';
 const popup={location:{href:''},closed:false,close:vi.fn()} as unknown as Window;vi.spyOn(window,'open').mockReturnValue(popup);
 const result=service.authorizeLiveProfile(true);
 const begin=http.expectOne(r=>r.url.endsWith('/tiktok/live-profile/begin'));
 expect(begin.request.headers.get('Authorization')).toBe('Bearer seller-session');expect(begin.request.body).toEqual({autorizar:true});
 begin.flush({id:'flow',secret:'initiator',url:'https://sandbox.test/start',publicOrigin:'https://sandbox.test'});
 await Promise.resolve();await Promise.resolve();
 window.dispatchEvent(new MessageEvent('message',{origin:'https://sandbox.test',source:popup,data:{type:'mio-tiktok',id:'flow',proof:'popup-proof'}}));
 await Promise.resolve();await Promise.resolve();
 const complete=http.expectOne(r=>r.url.endsWith('/tiktok/live-profile/complete'));
 expect(complete.request.headers.get('Authorization')).toBe('Bearer seller-session');expect(complete.request.body).toEqual({id:'flow',secret:'initiator',proof:'popup-proof'});
 complete.flush({profileAuthorized:true});await result;
 expect(auth.guardarSesion).not.toHaveBeenCalled();expect(popup.close).toHaveBeenCalled();
 });
 it('sin consentimiento de observación no abre OAuth',async()=>{
 const open=vi.spyOn(window,'open');await expect(service.authorizeLiveProfile(false)).rejects.toThrow('Autoriza');expect(open).not.toHaveBeenCalled();
 });

});
