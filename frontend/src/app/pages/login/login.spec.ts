import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, Subject } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { TikTokLoginService } from '../../services/tiktok-login.service';

import { Login } from './login';

describe('Login', () => {
  let component: Login;
  let fixture: ComponentFixture<Login>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [
        provideRouter([]),
        // Esta prueba de enlaces no depende de sesiones guardadas por otros tests.
        { provide: AuthService, useValue: { estaAutenticado: () => false, login: vi.fn() } },
        { provide: TikTokLoginService, useValue: { status: () => of({ enabled: false }) } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Login);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create and display visible links to terms and privacy policy', () => {
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(component).toBeTruthy();
    expect(el.querySelector('a[href="/terminos-y-condiciones"]')).toBeTruthy();
    expect(el.querySelector('a[href="/politica-de-privacidad"]')).toBeTruthy();
  });
  it('señala campos vacíos, relaciona la ayuda y enfoca el primer error sin llamar a la API', async () => {
    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await fixture.whenStable();
    const email = fixture.nativeElement.querySelector('#login-email') as HTMLInputElement;
    expect(TestBed.inject(AuthService).login).not.toHaveBeenCalled();
    expect(email.getAttribute('aria-invalid')).toBe('true');
    expect(email.getAttribute('aria-describedby')).toBe('login-email-error');
    expect(document.activeElement).toBe(email);
  });

  it('rechaza el correo mal formado en el formulario', async () => {
    const email = fixture.nativeElement.querySelector('#login-email') as HTMLInputElement;
    const password = fixture.nativeElement.querySelector('#login-password') as HTMLInputElement;
    email.value = 'correo-incompleto'; email.dispatchEvent(new Event('input'));
    password.value = 'Clave de prueba'; password.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await fixture.whenStable();
    expect(TestBed.inject(AuthService).login).not.toHaveBeenCalled();
    expect(email.getAttribute('aria-invalid')).toBe('true');
  });

  it('informa el envío pendiente y admite reintentar tras un error de conexión', async () => {
    const auth = TestBed.inject(AuthService);
    const request = new Subject<any>();
    vi.mocked(auth.login).mockReturnValue(request);
    for (const [id, value] of [['email', 'prueba@example.invalid'], ['password', 'Clave de prueba']]) {
      const input = fixture.nativeElement.querySelector('#login-' + id) as HTMLInputElement;
      input.value = value; input.dispatchEvent(new Event('input'));
    }
    await fixture.whenStable();
    const form = fixture.nativeElement.querySelector('form');
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await fixture.whenStable();
    expect(auth.login).toHaveBeenCalledTimes(1);
    expect(fixture.nativeElement.querySelector('form').getAttribute('aria-busy')).toBe('true');
    expect(fixture.nativeElement.querySelector('button[type=submit]').disabled).toBe(true);
    request.error({ status: 0 });
    expect(component.cargando).toBe(false);
    expect(component.mensaje).toContain('Comprueba tu conexión');
    expect(fixture.nativeElement.querySelector('button[type=submit]').disabled).toBe(false);
  });

});
