import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SeoService } from './seo.service';

describe('SEO público sin tokens ni rutas privadas', () => {
  beforeEach(() => TestBed.configureTestingModule({providers:[provideRouter([])]}));
  it('indexa /tiendas sin parámetros y conserva privadas las rutas del comprador',()=>{
    const seo=TestBed.inject(SeoService);seo.apply('/tiendas?volver=privado');
    expect(document.querySelector<HTMLLinkElement>('link[rel=canonical]')?.href).toBe('https://mio-web.onrender.com/tiendas');
    expect(document.querySelector<HTMLMetaElement>('meta[name=robots]')?.content).toBe('index,follow');
    seo.apply('/cliente/inicio');expect(document.querySelector<HTMLMetaElement>('meta[name=robots]')?.content).toBe('noindex,nofollow,noarchive');
  });
  it('no incluye parámetros de retorno ni tokens en URLs canónicas públicas', () => {
    TestBed.inject(SeoService).apply('/bienvenida?token=secreto-de-prueba#retorno');
    expect(document.querySelector<HTMLLinkElement>('link[rel=canonical]')?.href).toBe('https://mio-web.onrender.com/bienvenida');
    expect(document.querySelector<HTMLMetaElement>('meta[name=robots]')?.content).toBe('index,follow');
  });
  it.each(['/productos','/cuenta','/verificar-correo?token=prueba','/recuperar?token=prueba','/ruta-inexistente'])('marca %s sin indexación y retira su canonical', route => {
    const seo=TestBed.inject(SeoService);seo.apply('/bienvenida');seo.apply(route);
    expect(document.querySelector<HTMLMetaElement>('meta[name=robots]')?.content).toBe('noindex,nofollow,noarchive');
    expect(document.querySelector('link[rel=canonical]')).toBeNull();
  });
});
