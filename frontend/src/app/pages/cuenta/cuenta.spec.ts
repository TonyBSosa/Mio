import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { Cuenta } from './cuenta';
import { AccountPolicyService } from '../../services/account-policy.service';
import { signal } from '@angular/core';
import { AuthService } from '../../services/auth.service';
import { TikTokLoginService } from '../../services/tiktok-login.service';
describe('Cuenta multirrol',()=>{
 let auth:any,tiktok:any;
 const profile={_id:'same-user',nombre:'Ana',rol:'vendedor',roles:['cliente','vendedor']};
 beforeEach(()=>{
   auth={obtenerPerfil:()=>of(profile),cambiarRol:vi.fn(()=>of({...profile,rol:'cliente'})),getToken:()=> 'same-token',guardarSesion:vi.fn(),redirigirPorRol:vi.fn()};
   tiktok={status:()=>of({enabled:true}),link:vi.fn(()=>Promise.resolve())};
   TestBed.configureTestingModule({imports:[Cuenta],providers:[{provide:AccountPolicyService,useValue:{enabled:signal(true)}},{provide:AuthService,useValue:auth},{provide:TikTokLoginService,useValue:tiktok}]});
 });
 it('apagado oculta controles y rechaza acciones sin alterar la sesión',async()=>{
   TestBed.inject(AccountPolicyService).enabled.set(false);
   const f=TestBed.createComponent(Cuenta),c=f.componentInstance;f.detectChanges();
   c.password='current';c.confirmar=true;c.autorizar=true;
   await c.cambiar();await c.vincular();
   expect(f.nativeElement.querySelector('form')).toBeNull();
   expect(f.nativeElement.querySelector('button')).toBeNull();
   expect(auth.cambiarRol).not.toHaveBeenCalled();expect(tiktok.link).not.toHaveBeenCalled();
   expect(auth.guardarSesion).not.toHaveBeenCalled();
 });
 it('cambia rol con el servidor conservando identidad y token',async()=>{
   const fixture=TestBed.createComponent(Cuenta),c=fixture.componentInstance;c.password='current';c.confirmar=true;
   await c.cambiar();expect(auth.cambiarRol).toHaveBeenCalledWith('cliente','current',true);
   expect(auth.guardarSesion).toHaveBeenCalledWith({...profile,rol:'cliente',token:'same-token'});
   expect(auth.redirigirPorRol).toHaveBeenCalled();expect(c.password).toBe('');expect(c.confirmar).toBe(false);
 });
 it('sin consentimiento no vincula; al fallar borra contraseña y conserva sesión',async()=>{
   const fixture=TestBed.createComponent(Cuenta),c=fixture.componentInstance;c.password='current';
   await c.vincular();expect(tiktok.link).not.toHaveBeenCalled();
   c.autorizar=true;tiktok.link.mockRejectedValue(new Error('conflict'));await c.vincular();
   expect(c.password).toBe('');expect(c.autorizar).toBe(false);expect(auth.guardarSesion).not.toHaveBeenCalled();expect(c.mensaje()).toContain('No se pudo vincular');
 });
 it('fallo al cambiar rol no modifica sesión ni redirige',async()=>{
   const fixture=TestBed.createComponent(Cuenta),c=fixture.componentInstance;c.password='current';
   auth.cambiarRol.mockReturnValue(throwError(()=>new Error('403')));await c.cambiar();
   expect(auth.guardarSesion).not.toHaveBeenCalled();expect(auth.redirigirPorRol).not.toHaveBeenCalled();expect(c.password).toBe('');
 });
 it('OAuth apagado deshabilita vínculo y mantiene etiquetas accesibles',()=>{
   tiktok.status=()=>of({enabled:false});const fixture=TestBed.createComponent(Cuenta);fixture.detectChanges();
   const root=fixture.nativeElement as HTMLElement;
   expect(root.querySelector('input[type=password]')?.getAttribute('autocomplete')).toBe('current-password');
   const button=Array.from(root.querySelectorAll('button')).find(b=>b.textContent?.includes('Vincular'));
   expect(button?.disabled).toBe(true);expect(root.querySelector('[role=status]')).toBeTruthy();
 });
});
