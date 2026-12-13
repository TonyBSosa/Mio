import { TestBed } from '@angular/core/testing';
import { SwUpdate } from '@angular/service-worker';
import { Subject } from 'rxjs';
import { PwaService, PWA_WINDOW } from './pwa.service';
import { ToastService } from './toast.service';

describe('PWA: privacidad, instalación y actualizaciones', () => {
  let browser: Window, reload: ReturnType<typeof vi.fn>, versions: Subject<any>;
  beforeEach(() => {
    reload = vi.fn(); versions = new Subject();
    browser = Object.assign(new EventTarget(), { navigator: { onLine: true }, location: { reload }, matchMedia: () => ({ matches: false }) }) as unknown as Window;
    TestBed.configureTestingModule({ providers: [
      { provide: PWA_WINDOW, useValue: browser },
      { provide: SwUpdate, useValue: { isEnabled: true, versionUpdates: versions } },
      { provide: ToastService, useValue: { info: vi.fn(), error: vi.fn() } },
    ] });
  });
  it('retira el contenido privado al desconectarse y no recarga automáticamente al volver Internet', () => {
    const pwa=TestBed.inject(PwaService);
    browser.dispatchEvent(new Event('offline'));
    expect(pwa.interrumpida()).toBe(true);expect(pwa.online()).toBe(false);
    browser.dispatchEvent(new Event('online'));
    expect(pwa.online()).toBe(true);expect(pwa.interrumpida()).toBe(true);
    expect(reload).not.toHaveBeenCalled();
    pwa.reintentar();expect(reload).toHaveBeenCalledOnce();
  });
  it('una versión disponible avisa, permite posponer y solo recarga tras la acción explícita', () => {
    const pwa=TestBed.inject(PwaService);
    versions.next({type:'VERSION_READY',currentVersion:{hash:'a'},latestVersion:{hash:'b'}});
    expect(pwa.actualizacion()).toBe(true);expect(reload).not.toHaveBeenCalled();
    pwa.pedirActualizacion();expect(pwa.confirmarActualizacion()).toBe(true);
    pwa.confirmarActualizacion.set(false);expect(reload).not.toHaveBeenCalled();
    pwa.pedirActualizacion();pwa.aplicarActualizacion();expect(reload).toHaveBeenCalledOnce();
  });
  it('no ofrece instalar si el navegador no proporciona esa capacidad', () => {
    const pwa=TestBed.inject(PwaService);expect(pwa.instalable()).toBe(false);
  });
  it('solo abre el diálogo de instalación por una acción del usuario y no repite un prompt consumido', async () => {
    const pwa=TestBed.inject(PwaService);
    const event=Object.assign(new Event('beforeinstallprompt',{cancelable:true}), {prompt:vi.fn().mockResolvedValue(undefined),userChoice:Promise.resolve({outcome:'dismissed'})});
    browser.dispatchEvent(event);expect(event.defaultPrevented).toBe(true);
    expect(event.prompt).not.toHaveBeenCalled();expect(pwa.instalable()).toBe(true);
    await pwa.instalar();await pwa.instalar();expect(event.prompt).toHaveBeenCalledOnce();expect(pwa.instalable()).toBe(false);
  });
  it('pospone el aviso cuando hay un formulario modal abierto y conserva la acción para después', () => {
    const pwa=TestBed.inject(PwaService),dialog=document.createElement('dialog');
    dialog.setAttribute('open','');document.body.appendChild(dialog);
    try {
      versions.next({type:'VERSION_READY',currentVersion:{hash:'a'},latestVersion:{hash:'b'}});
      expect(pwa.actualizacion()).toBe(true);expect(TestBed.inject(ToastService).info).not.toHaveBeenCalled();
      pwa.pedirActualizacion();expect(pwa.confirmarActualizacion()).toBe(false);expect(reload).not.toHaveBeenCalled();
    } finally { dialog.remove(); }
    pwa.pedirActualizacion();expect(pwa.confirmarActualizacion()).toBe(true);
  });

});
