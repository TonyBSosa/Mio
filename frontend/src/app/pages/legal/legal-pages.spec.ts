import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { Router, provideRouter } from '@angular/router';
import { App } from '../../app';
import { routes } from '../../app.routes';
import { AuthService } from '../../services/auth.service';
import { LEGAL_DOCUMENT_META } from '../../legal/legal-metadata';

describe('Páginas legales públicas (/terminos-y-condiciones y /politica-de-privacidad)', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideRouter(routes)],
    }).compileComponents();
  });

  it('renderiza /terminos-y-condiciones sin autenticación con sus 12 secciones, fecha y footer público', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/terminos-y-condiciones');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(router.url).toBe('/terminos-y-condiciones');
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('h1')?.textContent).toContain('Términos y condiciones de uso');
    expect(el.querySelectorAll('.legal-section').length).toBe(12);
    expect(el.querySelector('time')?.getAttribute('datetime')).toBe(
      LEGAL_DOCUMENT_META.ultimaActualizacionIso,
    );
    expect(el.textContent).toContain(LEGAL_DOCUMENT_META.terminosVersion);
    expect(el.textContent).toContain('TikTok');
    expect(el.querySelector('.app-footer a[href="/terminos-y-condiciones"]')).toBeTruthy();
    expect(el.querySelector('.app-footer a[href="/politica-de-privacidad"]')).toBeTruthy();
  });

  it('renderiza /politica-de-privacidad sin autenticación, diferencia estado actual vs TikTok futuro y no redirige con token expirado', async () => {
    const payloadVencido = btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) - 120 }));
    localStorage.setItem('token', `eyJhbGciOiJIUzI1NiJ9.${payloadVencido}.firma`);
    localStorage.setItem('usuario', JSON.stringify({ nombre: 'Histórico', rol: 'vendedor' }));

    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    const auth = TestBed.inject(AuthService);

    await router.navigateByUrl('/politica-de-privacidad');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(auth.verificarSesionActiva(true)).toBe(false);
    expect(router.url).toBe('/politica-de-privacidad');

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('h1')?.textContent).toContain('Política de privacidad');
    expect(el.querySelectorAll('.legal-section').length).toBe(11);
    expect(el.textContent).toContain('localStorage');
    expect(el.textContent).toContain('TikTok Login Kit');
    expect(el.textContent).toContain('Pendiente de confirmación por el titular');
  });
});
