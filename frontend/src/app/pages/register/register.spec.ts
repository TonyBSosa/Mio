import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { of } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { provideRouter } from '@angular/router';
import { LEGAL_DOCUMENT_META } from '../../legal/legal-metadata';

import { Register } from './register';

describe('Register', () => {
  let component: Register;
  let fixture: ComponentFixture<Register>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Register],
      providers: [provideHttpClient(), provideRouter([])],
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
});
