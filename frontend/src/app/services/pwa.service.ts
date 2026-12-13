import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, InjectionToken, inject, signal } from '@angular/core';
import { SwUpdate } from '@angular/service-worker';
import { ToastService } from './toast.service';

export const PWA_WINDOW = new InjectionToken<Window | null>('PWA_WINDOW', {
  providedIn: 'root', factory: () => inject(DOCUMENT).defaultView,
});
interface InstallEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}
@Injectable({ providedIn: 'root' })
export class PwaService {
  private readonly win = inject(PWA_WINDOW);
  private readonly doc = inject(DOCUMENT);
  private readonly updates = inject(SwUpdate, { optional: true });
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private promptEvent: InstallEvent | null = null;
  readonly online = signal(this.win?.navigator.onLine !== false);
  readonly interrumpida = signal(!this.online());
  readonly instalable = signal(false);
  readonly instalada = signal(Boolean(this.win?.matchMedia?.('(display-mode: standalone)').matches || (this.win?.navigator as Navigator & { standalone?: boolean })?.standalone));
  readonly actualizacion = signal(false);
  readonly confirmarActualizacion = signal(false);
  readonly instalando = signal(false);
  readonly mensaje = signal('');

  constructor() {
    if (this.win) {
      const offline = () => { this.online.set(false); this.interrumpida.set(true); };
      const online = () => this.online.set(true);
      const install = (event: Event) => {
        event.preventDefault(); this.promptEvent = event as InstallEvent;
        this.instalable.set(!this.instalada());
      };
      const installed = () => { this.promptEvent = null; this.instalable.set(false); this.instalada.set(true); };
      for (const [name, listener] of [['offline', offline], ['online', online], ['beforeinstallprompt', install], ['appinstalled', installed]] as const) {
        this.win.addEventListener(name, listener);
        this.destroyRef.onDestroy(() => this.win?.removeEventListener(name, listener));
      }
    }
    if (this.updates?.isEnabled) {
      const sub = this.updates.versionUpdates.subscribe(event => {
        if (event.type === 'VERSION_READY') {
          this.actualizacion.set(true);
          if (this.doc.querySelector('dialog[open]')) return;
          this.toast.info('Hay una nueva versión de MIO. Puedes actualizar cuando termines tu operación.', 6200,
            { etiqueta: 'Revisar', callback: () => this.pedirActualizacion() });
        }
      });
      this.destroyRef.onDestroy(() => sub.unsubscribe());
    }
  }
  sinConexion() { this.online.set(false); this.interrumpida.set(true); }

  async instalar() {
    const event = this.promptEvent;
    if (!event || this.instalando()) return;
    this.instalando.set(true); this.mensaje.set('');
    try {
      await event.prompt(); await event.userChoice;
    } catch { this.mensaje.set('No se pudo abrir la instalación. Puedes buscar la opción en el menú de tu navegador.'); }
    finally { this.promptEvent = null; this.instalable.set(false); this.instalando.set(false); }
  }
  pedirActualizacion() {
    if (this.actualizacion() && !this.doc.querySelector('dialog[open]')) this.confirmarActualizacion.set(true);
  }
  aplicarActualizacion() {
    if (!this.actualizacion() || !this.confirmarActualizacion() || !this.online()) return;
    // Recargar cambia de versión completa; nunca activar archivos nuevos sobre una sesión abierta.
    this.win?.location.reload();
  }
  reintentar() {
    if (this.win?.navigator.onLine) this.win.location.reload();
    else this.mensaje.set('Todavía no hay conexión. Revisa tu Internet e inténtalo de nuevo.');
  }
}
