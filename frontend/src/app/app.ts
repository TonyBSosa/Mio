import { PwaService } from './services/pwa.service';
import { SeoService } from './services/seo.service';
import { ModalComponent } from './shared/ui/modal/modal';
import { Component, ElementRef, HostListener, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Subscription, filter } from 'rxjs';
import { AuthService } from './services/auth.service';
import { AccountPolicyService } from './services/account-policy.service';
import { LiveService } from './services/live.service';
import { GuiaBienvenida } from './shared/guia-bienvenida/guia-bienvenida';
import { GuiaBienvenidaService, RolGuia } from './shared/guia-bienvenida/guia-bienvenida.service';
import { ToastHostComponent } from './shared/ui/toast-host/toast-host';
import { environment } from '../environments/environment';
import { SITIO_PUBLICO_CONFIG } from './shared/config/sitio-publico.config';

const RUTAS_VENDEDOR = new Set([
  '/dashboard',
  '/live-activo',
  '/pedidos',
  '/productos',
  '/clientes',
  '/lives',
  '/resumen',
  '/perfil-vendedor',
]);

const TITULOS_RUTA: Record<string, string> = {
  '/dashboard': 'Resumen de tienda',
  '/live-activo': 'Cabina Live en vivo',
  '/pedidos': 'Pedidos y apartados',
  '/productos': 'Catálogo de productos',
  '/clientes': 'Directorio de clientes',
  '/lives': 'Eventos Live',
  '/resumen': 'Reportes y cierres',
  '/perfil-vendedor': 'Perfil y vitrina pública',
  '/admin/usuarios': 'Gestión de usuarios',
  '/admin/centro-control': 'Centro de control',
  '/cliente/inicio': 'Explorar tiendas y eventos',
  '/cliente/perfil': 'Mi cuenta',
};

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, ToastHostComponent, GuiaBienvenida, ModalComponent],
  templateUrl: './app.html',
  styleUrls: ['./app.css'],
})
export class App implements OnInit, OnDestroy {
  readonly pwa = inject(PwaService);
  private readonly seo = inject(SeoService);
  protected readonly accountPolicy = inject(AccountPolicyService);
  readonly isProduction = environment.production;
  readonly developmentLabel = (environment as { developmentLabel?: string }).developmentLabel;
  readonly contactoPublico = SITIO_PUBLICO_CONFIG;
  readonly tieneContactoPublico = Boolean(
    SITIO_PUBLICO_CONFIG.contactoCorreo || SITIO_PUBLICO_CONFIG.contactoWhatsApp,
  );
  private readonly hostRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  protected readonly liveService = inject(LiveService);
  protected readonly guiaService = inject(GuiaBienvenidaService);
  private routerSub?: Subscription;

  protected readonly title = signal('MIO');
  protected readonly rutaActual = signal(
    typeof window !== 'undefined' ? window.location.pathname : '/bienvenida',
  );
  protected readonly usuario = signal<any>(null);
  protected readonly estaAutenticado = signal(false);
  protected readonly menuMovilAbierto = signal(false);
  protected readonly menuPublicoAbierto = signal(false);
  protected readonly headerConSombra = signal(false);

  protected readonly esWorkspaceVendedor = computed(() =>
    RUTAS_VENDEDOR.has(this.rutaActual()),
  );

  protected readonly esWorkspaceAdmin = computed(() =>
    this.rutaActual().startsWith('/admin'),
  );

  protected readonly esWorkspaceCliente = computed(() =>
    this.rutaActual().startsWith('/cliente') ||
    (this.rutaActual().startsWith('/catalogo/') && this.estaAutenticado() && this.usuario()?.rol === 'cliente'),
  );

  protected readonly esModoWorkspace = computed(
    () =>
      this.esWorkspaceVendedor() ||
      this.esWorkspaceAdmin() ||
      this.esWorkspaceCliente(),
  );

  protected readonly esBienvenida = computed(
    () => this.rutaActual() === '/bienvenida' || this.rutaActual() === '/',
  );

  protected readonly tituloSeccionActual = computed(
    () =>
      TITULOS_RUTA[this.rutaActual()] ||
      (this.rutaActual().startsWith('/admin/centro-control')
        ? 'Centro de control'
        : this.rutaActual().startsWith('/catalogo/')
          ? 'Explorar tienda'
          : 'Espacio de trabajo'),
  );

  protected readonly enlaceCatalogoPublico = computed(() => {
    const u = this.usuario();
    const id = u?._id || u?.id;
    return id ? `/catalogo/${id}` : '';
  });

  protected readonly inicialesUsuario = computed(() => {
    const nombre = (this.usuario()?.nombre || '').trim();
    if (!nombre) return 'M';
    const partes = nombre.split(/\s+/).filter(Boolean);
    if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
    return (partes[0][0] + partes[1][0]).toUpperCase();
  });

  ngOnInit() {
    this.seo.connect();
    this.accountPolicy.load().subscribe();
    this.sincronizarEstado(this.router.url);
    this.authService.iniciarVigilanciaSesion();
    this.routerSub = this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe((event) => {
        this.sincronizarEstado(event.urlAfterRedirects || event.url);
        this.menuMovilAbierto.set(false);
        this.menuPublicoAbierto.set(false);
        this.authService.iniciarVigilanciaSesion();
      });
  }

  ngOnDestroy() {
    this.routerSub?.unsubscribe();
    this.authService.cancelarTemporizadorExpiracion();
  }

  @HostListener('document:visibilitychange')
  onVisibilityChange() {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
      this.authService.verificarSesionActiva(true);
      this.sincronizarEstado(this.router.url);
    }
  }

  @HostListener('window:storage', ['$event'])
  onStorageChange(event: StorageEvent) {
    if (event.key === 'token' && !event.newValue) {
      this.authService.cancelarTemporizadorExpiracion();
      this.sincronizarEstado(this.router.url);
      if (this.esModoWorkspace()) {
        this.router.navigate(['/login']);
      }
    }
  }

  @HostListener('window:scroll')
  onWindowScroll() {
    if (typeof window !== 'undefined') {
      this.headerConSombra.set(window.scrollY > 8);
    }
  }

  @HostListener('document:keydown.escape')
  onEscapeKey() {
    if (this.menuMovilAbierto()) {
      this.menuMovilAbierto.set(false);
    }
    if (this.menuPublicoAbierto()) {
      this.cerrarMenuPublico(true);
    }
  }

  @HostListener('document:keydown.tab', ['$event'])
  onTrapFocusPublicMenu(event: Event) {
    if (!this.menuPublicoAbierto()) return;
    const kb = event as KeyboardEvent;
    const panel = this.hostRef.nativeElement.querySelector<HTMLElement>('#public-mobile-menu');
    if (!panel) return;
    const focusables = Array.from(
      panel.querySelectorAll<HTMLElement>('a[href], button:not(:disabled)'),
    ).filter((el) => el.offsetParent !== null);
    if (!focusables.length) return;
    const primero = focusables[0];
    const ultimo = focusables[focusables.length - 1];
    const activo = document.activeElement as HTMLElement | null;
    if (kb.shiftKey && (activo === primero || !panel.contains(activo))) {
      kb.preventDefault();
      ultimo.focus();
    } else if (!kb.shiftKey && (activo === ultimo || !panel.contains(activo))) {
      kb.preventDefault();
      primero.focus();
    }
  }

  protected alternarMenuMovil() {
    this.menuMovilAbierto.update((abierto) => !abierto);
  }

  protected cerrarMenuMovil() {
    this.menuMovilAbierto.set(false);
  }

  protected alternarMenuPublico() {
    const abrir = !this.menuPublicoAbierto();
    this.menuPublicoAbierto.set(abrir);
    if (abrir) {
      setTimeout(() => {
        this.hostRef.nativeElement
          .querySelector<HTMLElement>('#public-mobile-menu a, #public-mobile-menu button')
          ?.focus();
      });
    }
  }

  protected cerrarMenuPublico(devolverFoco = false) {
    this.menuPublicoAbierto.set(false);
    if (devolverFoco) {
      setTimeout(() => {
        this.hostRef.nativeElement.querySelector<HTMLButtonElement>('#public-menu-trigger')?.focus();
      });
    }
  }

  protected irAMiEspacio() {
    this.cerrarMenuMovil();
    this.cerrarMenuPublico();
    this.authService.redirigirPorRol();
  }

  protected abrirGuia(rol?: RolGuia) {
    this.cerrarMenuMovil();
    const rolObjetivo: RolGuia = rol ?? (this.esWorkspaceVendedor() ? 'vendedor' : 'cliente');
    this.guiaService.abrir(rolObjetivo);
  }

  protected cerrarSesion() {
    this.cerrarMenuMovil();
    this.cerrarMenuPublico();
    this.authService.logout();
  }

  private sincronizarEstado(url: string) {
    const limpia = (url || '/bienvenida').split('?')[0].split('#')[0] || '/bienvenida';
    this.rutaActual.set(limpia);
    this.usuario.set(this.authService.getUsuario());
    this.estaAutenticado.set(this.authService.estaAutenticado());
    if (this.esWorkspaceVendedor()) {
      this.guiaService.sincronizar('vendedor');
      if (this.estaAutenticado()) {
        this.liveService.obtenerLiveActivo().subscribe({ error: () => {} });
      }
    } else if (this.esWorkspaceCliente()) {
      this.guiaService.sincronizar('cliente');
    }
  }
}
