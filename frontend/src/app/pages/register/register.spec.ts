import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { provideRouter } from '@angular/router';
import { LEGAL_DOCUMENT_META } from '../../legal/legal-metadata';
import { TikTokLoginService } from '../../services/tiktok-login.service';

import { Register } from './register';

describe('Register', () => {
  let component: Register;
  let fixture: ComponentFixture<Register>;
  let tiktok: {status: ReturnType<typeof vi.fn>; login: ReturnType<typeof vi.fn>};

  beforeEach(async () => {
    tiktok = { status: vi.fn(() => of({enabled:true,registrationRoles:['cliente','vendedor']})), login: vi.fn(() => Promise.resolve('')) };
    await TestBed.configureTestingModule({
      imports: [Register],
      providers: [provideHttpClient(), provideRouter([]), {provide:TikTokLoginService,useValue:tiktok}],
    }).compileComponents();

    fixture = TestBed.createComponent(Register);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create and expose links to terms and privacy policy', () => {
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(component).toBeTruthy();
    expect(el.querySelector('a[href="/terminos-y-condiciones"]')).toBeTruthy();
    expect(el.querySelector('a[href="/politica-de-privacidad"]')).toBeTruthy();
    const checkbox = el.querySelector('#register-terminos') as HTMLInputElement;
    expect(checkbox).toBeTruthy();
    expect(checkbox.getAttribute('aria-invalid')).toBe('false');
  });

  it('bloquea el envío si no se aceptan explícitamente los términos y muestra error accesible', () => {
    const auth = TestBed.inject(AuthService);
    const spyRegister = vi.spyOn(auth, 'register');

    component.nombre = 'Prueba';
    component.email = 'test@example.invalid';
    component.password = 'Una frase sintética';
    component.aceptaTerminos = false;
    component.register();
    fixture.detectChanges();

    expect(spyRegister).not.toHaveBeenCalled();
    expect(component.mostrarErrorTerminos).toBe(true);
    const el = fixture.nativeElement as HTMLElement;
    const checkbox = el.querySelector('#register-terminos') as HTMLInputElement;
    expect(checkbox.getAttribute('aria-invalid')).toBe('true');
    expect(checkbox.getAttribute('aria-describedby')).toBe('register-terminos-error');
    expect(el.querySelector('#register-terminos-error')?.textContent).toContain('Marca esta casilla');
  });

  it('registro pendiente envía versión de términos aceptados, no guarda sesión completa y navega a verificación', () => {
    const auth = TestBed.inject(AuthService);
    const spyRegister = vi
      .spyOn(auth, 'register')
      .mockReturnValue(of({ verificationRequired: true, verificationToken: 'limitado' }));
    const iniciar = vi.spyOn(auth, 'iniciarVerificacion').mockReturnValue(true);
    const guardar = vi.spyOn(auth, 'guardarSesion');
    const redirigir = vi.spyOn(auth, 'redirigirPorRol');

    component.nombre = 'Prueba';
    component.email = 'test@example.invalid';
    component.password = 'Una frase sintética';
    component.aceptaTerminos = true;
    component.register();

    expect(spyRegister).toHaveBeenCalledWith(
      'Prueba',
      'test@example.invalid',
      'Una frase sintética',
      'vendedor',
      {
        terminosAceptados: true,
        terminosVersion: LEGAL_DOCUMENT_META.terminosVersion,
        privacidadVersion: LEGAL_DOCUMENT_META.privacidadVersion,
      },
    );
    expect(iniciar).toHaveBeenCalled();
    expect(guardar).not.toHaveBeenCalled();
    expect(redirigir).not.toHaveBeenCalled();
    expect(component.password).toBe('');
  });

  it('ofrece registro TikTok tanto al seleccionar Comprador como Vendedor', () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-tiktok-login button')?.textContent).toContain('Registrarse con TikTok');
    component.cambiarRol('cliente');fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-tiktok-login button')?.textContent).toContain('Registrarse con TikTok');
    component.cambiarRol('vendedor');fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-tiktok-login button')?.textContent).toContain('Registrarse con TikTok');
  });

  it('oculta la opción de registro cuando TikTok está deshabilitado o falla su estado', () => {
    for (const response of [of({enabled:false}),throwError(() => new Error('Estado no disponible'))]) {
      tiktok.status.mockReturnValue(response);
      const disabled=TestBed.createComponent(Register);disabled.detectChanges();
      expect(disabled.nativeElement.querySelector('app-tiktok-login button')).toBeNull();
      disabled.componentInstance.cambiarRol('cliente');disabled.detectChanges();
      expect(disabled.nativeElement.querySelector('app-tiktok-login button')).toBeNull();disabled.destroy();
    }
    expect(tiktok.login).not.toHaveBeenCalled();
  });

  for(const role of ['cliente','vendedor'] as const) it('reutiliza OAuth con términos y rol seleccionado: '+role, async () => {
    const auth=TestBed.inject(AuthService),local=vi.spyOn(auth,'register'),redirect=vi.spyOn(auth,'redirigirPorRol').mockImplementation(()=>{});
    component.cambiarRol(role);fixture.detectChanges();
    const element=fixture.nativeElement.querySelector('app-tiktok-login') as HTMLElement;
    const button=element.querySelector('button') as HTMLButtonElement;
    expect(button.type).toBe('button');expect(button.disabled).toBe(true);
    button.click();expect(tiktok.login).not.toHaveBeenCalled();
    expect(element.querySelector('a[href="/terminos-y-condiciones"]')).toBeTruthy();
    expect(element.querySelector('a[href="/politica-de-privacidad"]')).toBeTruthy();
    const terms=element.querySelector('input[type="checkbox"]') as HTMLInputElement;
    terms.checked=true;terms.dispatchEvent(new Event('change'));await fixture.whenStable();fixture.detectChanges();
    expect(button.disabled).toBe(false);button.click();await fixture.whenStable();
    expect(tiktok.login).toHaveBeenCalledExactlyOnceWith('',undefined,{
      terminosAceptados:true,terminosVersion:LEGAL_DOCUMENT_META.terminosVersion,privacidadVersion:LEGAL_DOCUMENT_META.privacidadVersion,rol:role,
    });
    expect(local).not.toHaveBeenCalled();expect(redirect).toHaveBeenCalledOnce();
  });
});
