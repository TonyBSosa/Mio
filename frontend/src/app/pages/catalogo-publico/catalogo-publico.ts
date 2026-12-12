import { DeseosService } from '../../services/deseos.service';
import { Subscription, Observable, of, switchMap } from 'rxjs';
import { TikTokLogin } from '../../shared/tiktok-login/tiktok-login';
import {
  ChangeDetectorRef,
  Component,
  DestroyRef,
  HostListener,
  OnInit,
  inject,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';

import { CatalogoPublicoService } from '../../services/catalogo-publico.service';
import { BadgeTone, StatusBadgeComponent } from '../../shared/ui/status-badge/status-badge';
import { AuthService } from '../../services/auth.service';
import { SolicitudApartadoService } from '../../services/solicitud-apartado.service';
import { ToastService } from '../../services/toast.service';
import { ComprasTienda } from './compras-tienda';
import { ModalComponent } from '../../shared/ui/modal/modal';
import { environment } from '../../../environments/environment';
import { BolsaVisitaService } from '../../services/bolsa-visita.service';
import { PaginationComponent, paginarLista } from '../../shared/ui/pagination/pagination';
import { formatearMontoEsHn } from '../../shared/utils/formato-comercial';

@Component({
  selector: 'app-catalogo-publico',
  imports: [FormsModule, RouterModule, StatusBadgeComponent, ComprasTienda, ModalComponent, TikTokLogin, PaginationComponent],
  templateUrl: './catalogo-publico.html',
  styleUrl: './catalogo-publico.css',
})
export class CatalogoPublico implements OnInit {
  private deseosApi = inject(DeseosService);
  deseos = new Set<string>();
  soloDeseos = false;
  get compradorAutenticado() { return this.auth.estaAutenticado() && this.auth.getRol() === 'cliente'; }
  alternarVistaDeseos() { this.soloDeseos = !this.soloDeseos; this.filtrarProductos(); }
  cargandoDeseos = false;
  guardandoDeseos: Record<string, boolean> = {};
  errorDeseos = '';
  private contextoDeseos = '';
  private versionDeseos = 0;
  private readonly destroyRef = inject(DestroyRef);
  perfil: any = null;
  productos: any[] = [];
  productosFiltrados: any[] = [];
  paginaProductos = 1;
  porPaginaProductos = 12;

  get paginacionProductos() {
    return paginarLista(this.productosFiltrados, this.paginaProductos, this.porPaginaProductos);
  }
  categorias: string[] = [];
  lives: any[] = [];
  liveActivo: any = null;
  livesProgramados: any[] = [];
  filtroProducto = '';
  filtroCategoria = '';
  filtroPrecioMaximo: any = '';
  mostrarApartados = true;
  mostrarVendidos = false;
  filtrosAbiertos = false;
  private readonly toast = inject(ToastService);
  private _mensaje = '';
  get mensaje(): string {
    return this._mensaje;
  }
  set mensaje(valor: string) {
    this._mensaje = valor;
    if (valor) {
      this.toast.exito(valor);
    }
  }
  error = '';
  cargando = false;
  vendedorId = '';
  fotosConError = new Set<string>();
  productoSolicitud: any = null;
  guardandoSolicitud = false;
  errorSolicitud = '';
  solicitudesEnviadas = new Set<string>();
  cargandoSolicitudes = false;
  errorEstadoSolicitudes = '';
  private contextoSolicitudes = '';
  private versionSolicitudes = 0;
  private consultaSolicitudes?: Subscription;
  fotoLocalError = false;
  operacionLive: any = null;
  urlCanonica = '';
  qrUrl = '';
  qrAbierto = false;
  comprasAbiertas = false;
  bolsa = new Set<string>();
  private bolsaVisita = inject(BolsaVisitaService);
  private regresoProcesado = false;
  private refreshing = false;

  constructor(
    private route: ActivatedRoute,
    private catalogoPublicoService: CatalogoPublicoService,
    private detectorCambios: ChangeDetectorRef,
    private auth: AuthService,
    private solicitudes: SolicitudApartadoService,
    private router: Router,
  ) {}

  ngOnInit() {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      const seller = params.get('vendedorId') || '';
      if (seller !== this.vendedorId) {
        this.vendedorId = seller; this.bolsa = this.bolsaVisita.deTienda(seller); this.comprasAbiertas = false;
        this.regresoProcesado = false; this.solicitudesEnviadas.clear(); this.productoSolicitud = null;
        this.productos = []; this.productosFiltrados = []; this.perfil = null; this.paginaProductos = 1;
        this.cargarCatalogo();
      }
    });
    const poll = setInterval(() => {
      if (document.visibilityState === 'visible' && !this.refreshing && !this.cargando) this.cargarCatalogo(true);
    }, 5000);
    this.destroyRef.onDestroy(() => clearInterval(poll));
  }

  @HostListener('document:visibilitychange')
  onVisibilityRefresh() {
    if (
      typeof document !== 'undefined' &&
      document.visibilityState === 'visible' &&
      this.vendedorId &&
      !this.refreshing &&
      !this.cargando
    ) {
      this.cargarCatalogo(true);
    }
  }

  cargarCatalogo(silencioso = false) {
    this.mensaje = '';
    this.error = '';

    if (!this.vendedorId) {
      this.error = 'Catalogo no encontrado';
      this.cargando = false;
      this.detectorCambios.detectChanges();
      return;
    }

    this.refreshing = true;
    if (!silencioso) this.cargando = true;

    this.cargarDeseos();
    this.cargarSolicitudesPropias();
    const sellerAtStart = this.vendedorId;
    this.catalogoPublicoService.obtenerCatalogo(this.vendedorId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (respuesta: any) => {
        if (sellerAtStart !== this.vendedorId) return;
        this.perfil = respuesta.perfil;
        if(this.perfil?.mostrarPrecios === false) this.filtroPrecioMaximo = '';
        this.productos = respuesta.productos || [];
        const regreso = this.route.snapshot.queryParamMap.get('producto');
        this.operacionLive = respuesta.operacionLive || null;
        this.urlCanonica = respuesta.urlCanonica || '';
        this.qrUrl = `${environment.apiUrl}/public/catalogo/${this.vendedorId}/qr`;
        const productoRegreso = !this.regresoProcesado && this.productos.find(p => p._id === regreso && p.estado === 'activo' && p.permiteSolicitud !== false);
        if (productoRegreso && this.auth.getRol() === 'cliente' && !this.solicitudesEnviadas.has(productoRegreso._id)) this.prepararContacto(productoRegreso);
        this.fotosConError.clear();
        this.actualizarCategorias();
        this.filtrarProductos(false);
        if (productoRegreso && this.productoSolicitud) {
          const indice = this.productosFiltrados.findIndex(p => p._id === productoRegreso._id);
          if (indice >= 0) this.paginaProductos = Math.floor(indice / this.porPaginaProductos) + 1;
        }
        this.lives = respuesta.lives || [];
        this.liveActivo = this.lives.find((live) => live.estado === 'activo') || (this.operacionLive?.estado === 'pausado' ? { nombre: 'Transmisión pausada', estado: 'pausado' } : null);
        this.livesProgramados = this.lives.filter(
          (live) => live.estado === 'programado',
        );
        this.cargando = false;
        this.refreshing = false;
        if (!this.regresoProcesado && this.route.snapshot.queryParamMap.get('compras') === '1' && this.auth.getRol() === 'cliente') this.comprasAbiertas = true;
        this.regresoProcesado = true;
        this.detectorCambios.detectChanges();
        if (productoRegreso && this.productoSolicitud) {
          const articulo = document.getElementById(`producto-${productoRegreso._id}`);
          articulo?.focus({ preventScroll: true });
          articulo?.scrollIntoView?.({ block: 'center' });
        }
      },
      error: (error) => {
        if (sellerAtStart !== this.vendedorId) return;
        console.error('Error al cargar catalogo publico', error);
        this.error = error.error?.mensaje || 'Error al cargar catalogo publico';
        this.cargando = false;
        this.refreshing = false;
        // Una respuesta fallida no permite seguir mostrando un catálogo posiblemente restringido.
        if (silencioso) { this.productos = []; this.productosFiltrados = []; this.operacionLive = null; }
        this.detectorCambios.detectChanges();
      },
    });
  }

  cargarDeseos(reintentar = false) {
    const usuario = this.auth.estaAutenticado() && this.auth.getRol() === 'cliente' ? String(this.auth.getUsuario()?._id || this.auth.getUsuario()?.id || '') : '';
    const contexto = usuario ? this.vendedorId + ':' + usuario : '';
    if (!reintentar && contexto === this.contextoDeseos) return;
    if (this.cargandoDeseos && contexto === this.contextoDeseos) return;
    this.contextoDeseos = contexto;
    this.deseos.clear(); this.errorDeseos = '';
    const version = ++this.versionDeseos;
    this.cargandoDeseos = !!contexto;
    if (!contexto) return;
    this.deseosApi.listar(this.vendedorId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: r => { if(version !== this.versionDeseos) return; this.deseos = new Set(r.productoIds); this.cargandoDeseos = false; this.filtrarProductos(); this.detectorCambios.detectChanges(); },
      error: () => { if(version !== this.versionDeseos) return; this.errorDeseos='No pudimos cargar tu lista de deseos.'; this.cargandoDeseos=false; this.detectorCambios.detectChanges(); },
    });
  }

  alternarDeseo(producto: any) {
    if(!this.auth.estaAutenticado()) { this.router.navigate(['/login'],{queryParams:{volver:'/catalogo/'+this.vendedorId+'?deseo='+producto._id}}); return; }
    if(this.auth.getRol()!=='cliente') { this.errorDeseos='La lista de deseos requiere una cuenta de comprador.'; return; }
    if(this.cargandoDeseos || this.errorDeseos || this.guardandoDeseos[producto._id]) return;
    const contexto=this.contextoDeseos;
    this.guardandoDeseos[producto._id]=true;
    const accion=this.deseos.has(producto._id)?this.deseosApi.quitar(producto._id):this.deseosApi.guardar(producto._id);
    accion.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next:r=>{this.guardandoDeseos[producto._id]=false;if(contexto!==this.contextoDeseos)return;if(r.guardado)this.deseos.add(producto._id);else this.deseos.delete(producto._id);this.filtrarProductos();this.detectorCambios.detectChanges();},
      error:()=>{this.guardandoDeseos[producto._id]=false;this.errorDeseos='No se pudo actualizar tu lista de deseos.';this.detectorCambios.detectChanges();}
    });
  }

  cargarSolicitudesPropias() {
    const comprador = this.auth.estaAutenticado() && this.auth.getRol() === 'cliente'
      ? String(this.auth.getUsuario()?._id || this.auth.getUsuario()?.id || '') : '';
    const contexto = comprador ? this.vendedorId + ':' + comprador : '';
    if (this.cargandoSolicitudes && contexto === this.contextoSolicitudes) return;
    this.consultaSolicitudes?.unsubscribe();
    const version = ++this.versionSolicitudes;
    if (contexto !== this.contextoSolicitudes) this.solicitudesEnviadas.clear();
    this.contextoSolicitudes = contexto;
    this.errorEstadoSolicitudes = '';
    this.cargandoSolicitudes = !!contexto;
    if (!contexto) return;
    const vendedor = this.vendedorId;
    const vigente = () => this.auth.estaAutenticado() && version === this.versionSolicitudes && vendedor === this.vendedorId &&
      this.auth.getRol() === 'cliente' && comprador === String(this.auth.getUsuario()?._id || this.auth.getUsuario()?.id || '');
    this.consultaSolicitudes = this.solicitudes.listar().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: lista => {
        if (!vigente()) return;
        this.solicitudesEnviadas = new Set(lista.filter(s => s.estado === 'pendiente' &&
          String(s.vendedorId) === vendedor).map(s => String(s.productoId)));
        if (this.productoSolicitud && this.solicitudesEnviadas.has(this.productoSolicitud._id)) {
          this.productoSolicitud = null;
          this.errorSolicitud = '';
        }
        this.cargandoSolicitudes = false;
        this.detectorCambios.detectChanges();
      },
      error: () => {
        if (!vigente()) return;
        this.cargandoSolicitudes = false;
        this.errorEstadoSolicitudes = 'No pudimos comprobar tus solicitudes. Reintenta antes de solicitar.';
        this.detectorCambios.detectChanges();
      },
    });
  }

  mostrarMensajeSeguimiento() {
    this.mensaje = 'Funcion disponible en una proxima version.';
    this.detectorCambios.detectChanges();
  }

  estadoDisponibilidadProducto(producto: any): 'disponible' | 'apartado' | 'vendido' {
    const disp = String(producto?.disponibilidad || '').toLowerCase();
    const est = String(producto?.estado || '').toLowerCase();
    if (disp === 'vendida' || disp === 'vendido' || est === 'vendido') {
      return 'vendido';
    }
    if (
      disp === 'reservada' ||
      disp === 'asignada_pedido' ||
      disp === 'bloqueada_revision' ||
      est === 'apartado' ||
      producto?.disponible === false
    ) {
      return 'apartado';
    }
    return 'disponible';
  }

  esProductoDisponible(producto: any): boolean {
    return (
      this.estadoDisponibilidadProducto(producto) === 'disponible' &&
      producto?.estado === 'activo'
    );
  }

  etiquetaEstadoProducto(producto: any): string {
    const estado = this.estadoDisponibilidadProducto(producto);
    if (estado === 'vendido') return 'Vendido';
    if (estado === 'apartado') return 'Reservada';
    return 'Disponible';
  }

  tonoEstadoProducto(producto: any): BadgeTone {
    const estado = this.estadoDisponibilidadProducto(producto);
    if (estado === 'vendido') return 'neutral';
    if (estado === 'apartado') return 'warning';
    return 'success';
  }

  get conteoApartadosCatalogo(): number {
    return this.productos.filter((p) => this.estadoDisponibilidadProducto(p) === 'apartado').length;
  }

  get conteoVendidosCatalogo(): number {
    return this.productos.filter((p) => this.estadoDisponibilidadProducto(p) === 'vendido').length;
  }

  get conteoDisponiblesCatalogo(): number {
    return this.productos.filter((p) => this.estadoDisponibilidadProducto(p) === 'disponible').length;
  }

  get fotosPorProducto(): Record<string, string> {
    const mapa: Record<string, string> = {};
    for (const p of this.productos) {
      if (p?._id && this.tieneFotoValida(p)) {
        mapa[String(p._id)] = this.obtenerFotoProducto(p);
      }
    }
    return mapa;
  }

  whatsappProducto(producto: any): string {
    if (!this.perfil?.whatsapp || this.perfil?.mostrarWhatsApp === false) return '';
    try {
      const url = new URL(this.obtenerEnlaceCanal(this.perfil.whatsapp, 'whatsapp'));
      if (url.protocol !== 'https:' || !['wa.me','api.whatsapp.com','web.whatsapp.com'].includes(url.hostname)) return '';
      url.searchParams.set('text', 'Hola, quisiera preguntar por ' + producto.nombre + (producto.codigo ? ' (código ' + producto.codigo + ')' : '') + '.');
      return url.href;
    } catch { return ''; }
  }

  formatearPrecio(valor: any): string {
    return formatearMontoEsHn(valor);
  }

  telefonoSolicitud = '';
  telefonoPerfil = '';
  compartirTelefono = false;
  cargandoTelefono = false;
  solicitarApartado(producto: any) {
    if (
      this.guardandoSolicitud || this.cargandoSolicitudes || !!this.errorEstadoSolicitudes || this.solicitudesEnviadas.has(producto._id) ||
      !this.esProductoDisponible(producto) ||
      producto.permiteSolicitud === false
    ) {
      return;
    }
    this.errorSolicitud = '';
    if (!this.auth.estaAutenticado()) {
      this.router.navigate(['/login'], { queryParams: { volver: this.regresoAlProducto(producto) } });
      return;
    }
    this.prepararContacto(producto);
    if (this.auth.getRol() !== 'cliente') {
      this.errorSolicitud = 'Para solicitar un apartado necesitás una cuenta de comprador.';
    }
  }

  private prepararContacto(producto: any) {
    this.productoSolicitud = producto;
    this.telefonoSolicitud = ''; this.telefonoPerfil = ''; this.compartirTelefono = false;
    if (this.auth.getRol() === 'cliente') {
      this.cargandoTelefono = true;
      this.auth.obtenerPerfil().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: perfil => { if (this.productoSolicitud !== producto) return; this.telefonoPerfil = perfil.telefono || ''; this.telefonoSolicitud = this.telefonoPerfil; this.cargandoTelefono = false; this.detectorCambios.markForCheck(); },
        error: () => { if (this.productoSolicitud !== producto) return; this.cargandoTelefono = false; this.detectorCambios.markForCheck(); },
      });
    }
  }

  cancelarSolicitud() {
    if (!this.guardandoSolicitud) { this.productoSolicitud = null; this.errorSolicitud = ''; }
  }

  puedeConfirmarSolicitud() { return this.auth.getRol() === 'cliente'; }

  confirmarSolicitud() {
    const producto = this.productoSolicitud;
    if (!producto || this.guardandoSolicitud || this.cargandoSolicitudes || !!this.errorEstadoSolicitudes || this.solicitudesEnviadas.has(producto._id) || !this.puedeConfirmarSolicitud() || !this.esProductoDisponible(producto) || producto.permiteSolicitud === false) return;
    this.guardandoSolicitud = true;
    this.errorSolicitud = '';
    const guardarContacto: Observable<unknown> = this.compartirTelefono && this.telefonoSolicitud !== this.telefonoPerfil
      ? this.auth.guardarTelefono(this.telefonoSolicitud) : of(null);
    guardarContacto.pipe(switchMap(() => this.solicitudes.crear(producto._id, this.compartirTelefono)), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.versionSolicitudes++;
        this.consultaSolicitudes?.unsubscribe();
        this.cargandoSolicitudes = false;
        this.errorEstadoSolicitudes = '';
        this.solicitudesEnviadas.add(producto._id);
        this.bolsa.delete(producto._id);
        this.productoSolicitud = null;
        this.guardandoSolicitud = false;
        this.toast.exito('Solicitud de apartado enviada a la tienda.');
        this.detectorCambios.detectChanges();
      },
      error: error => {
        this.guardandoSolicitud = false;
        this.errorSolicitud = error.error?.mensaje || 'No pudimos confirmar el envío. Revisá Mis apartados antes de intentar de nuevo.';
        if (error.status === 409) this.cargarSolicitudesPropias();
        if (error.status === 401) this.auth.descartarSesionVencida(this.regresoAlProducto(producto));
        this.detectorCambios.detectChanges();
      },
    });
  }

  private regresoAlProducto(producto: any) {
    return `/catalogo/${this.vendedorId}?producto=${producto._id}`;
  }
  agregarBolsa(producto: any) {
    if (!this.solicitudesEnviadas.has(producto._id) && producto.permiteSolicitud !== false && this.esProductoDisponible(producto)) {
      if (this.bolsa.has(producto._id)) {
        this.bolsa.delete(producto._id);
      } else {
        this.bolsa.add(producto._id);
      }
    }
  }
  get productosBolsa() { return [...this.bolsa].map(id => this.productos.find(p => p._id === id) || { _id: id, permiteSolicitud: false }); }
  abrirCompras() {
    if (!this.auth.estaAutenticado()) {
      this.router.navigate(['/login'], { queryParams: { volver: `/catalogo/${this.vendedorId}?compras=1` } }); return;
    }
    if (this.auth.getRol() !== 'cliente') { this.error = 'Inicia sesión con una cuenta de comprador para consultar tus compras.'; return; }
    this.comprasAbiertas = true;
  }
  cerrarCompras() {
    this.comprasAbiertas = false;
    this.cargarCatalogo(true);
  }
  solicitarDesdeBolsa(producto: any) { this.comprasAbiertas = false; this.solicitarApartado(producto); }
  get asistenciaUrl() {
    if (!this.perfil?.whatsapp) return '';
    try { const u = new URL(this.obtenerEnlaceCanal(this.perfil.whatsapp, 'whatsapp')); if (!['https:', 'http:'].includes(u.protocol)) return '';
      if (['wa.me', 'api.whatsapp.com', 'web.whatsapp.com'].includes(u.hostname)) u.searchParams.set('text', `Hola, necesito asistencia para revisar mis reservas en ${this.perfil.nombrePublico}.`);
      return u.href;
    } catch { return ''; }
  }

  filtrarProductos(reiniciarPagina = true) {
    if (reiniciarPagina) this.paginaProductos = 1;
    const textoProducto = this.filtroProducto.trim().toLowerCase();
    const precioMaximo = Number(this.filtroPrecioMaximo);

    this.productosFiltrados = this.productos.filter((producto) => {
      if (this.soloDeseos && !this.deseos.has(producto._id)) return false;
      const estadoVis = this.estadoDisponibilidadProducto(producto);
      if (estadoVis === 'apartado' && !this.mostrarApartados) return false;
      if (estadoVis === 'vendido' && !this.mostrarVendidos && !this.soloDeseos) return false;

      const codigo = String(producto.codigo || '').toLowerCase();
      const nombre = String(producto.nombre || '').toLowerCase();
      const descripcion = String(producto.descripcion || '').toLowerCase();
      const categoria = String(producto.categoria || '');
      const precio = Number(producto.precio) || 0;

      const coincideProducto =
        !textoProducto ||
        codigo.includes(textoProducto) ||
        nombre.includes(textoProducto) ||
        descripcion.includes(textoProducto);
      const coincideCategoria =
        !this.filtroCategoria || categoria === this.filtroCategoria;
      const coincidePrecio =
        !this.filtroPrecioMaximo ||
        (!Number.isNaN(precioMaximo) && precio <= precioMaximo);

      return coincideProducto && coincideCategoria && coincidePrecio;
    });
    this.paginaProductos = this.paginacionProductos.paginaSegura;
  }

  alternarFiltros() {
    this.filtrosAbiertos = !this.filtrosAbiertos;
  }

  seleccionarCategoria(categoria: string) {
    this.filtroCategoria = this.filtroCategoria === categoria ? '' : categoria;
    this.filtrarProductos();
  }

  tieneFiltrosActivos(): boolean {
    return Boolean(
      this.filtroProducto.trim() ||
        this.filtroCategoria ||
        !this.mostrarApartados ||
        !this.mostrarVendidos ||
        (this.filtroPrecioMaximo !== '' && this.filtroPrecioMaximo !== null),
    );
  }

  limpiarFiltros() {
    this.filtroProducto = '';
    this.filtroCategoria = '';
    this.filtroPrecioMaximo = '';
    this.mostrarApartados = true;
    this.mostrarVendidos = true;
    this.filtrarProductos();
  }

  actualizarCategorias() {
    const categoriasUnicas = this.productos
      .map((producto) => producto.categoria)
      .filter((categoria) => !!categoria);

    this.categorias = [...new Set(categoriasUnicas)];
  }

  obtenerFotoProducto(producto: any) {
    const foto =
      producto.foto || producto.imagen || producto.imagenUrl || producto.urlFoto || '';

    if (!foto) {
      return '';
    }

    if (
      foto.startsWith('http://') ||
      foto.startsWith('https://') ||
      foto.startsWith('/') ||
      foto.startsWith('data:')
    ) {
      return foto;
    }

    return `https://${foto}`;
  }

  private obtenerClaveFoto(producto: any): string {
    return String(producto?._id || producto?.codigo || producto?.nombre || '');
  }

  tieneFotoValida(producto: any): boolean {
    const url = this.obtenerFotoProducto(producto);
    if (!url) return false;
    return !this.fotosConError.has(this.obtenerClaveFoto(producto));
  }

  marcarErrorFoto(producto: any) {
    const clave = this.obtenerClaveFoto(producto);
    if (clave) {
      this.fotosConError.add(clave);
      this.detectorCambios.detectChanges();
    }
  }

  obtenerInicialesTienda(): string {
    const nombre = (this.perfil?.nombrePublico || 'Tienda MIO').trim();
    const partes = nombre.split(/\s+/).filter(Boolean);
    if (partes.length >= 2) {
      return `${partes[0][0]}${partes[1][0]}`.toUpperCase();
    }
    return nombre.slice(0, 2).toUpperCase();
  }

  obtenerEnlaceCanal(valor: string, tipo: 'whatsapp' | 'web' = 'web'): string {
    const limpio = String(valor || '').trim();
    if (!limpio) return '';

    if (limpio.startsWith('http://') || limpio.startsWith('https://') || limpio.startsWith('/')) {
      return limpio;
    }

    if (tipo === 'whatsapp') {
      const digitos = limpio.replace(/[^\d]/g, '');
      if (digitos.length >= 8 && !limpio.includes('wa.me')) {
        return `https://wa.me/${digitos}`;
      }
    }

    return `https://${limpio}`;
  }

  tieneCanalesContacto(): boolean {
    if (!this.perfil) return false;
    return Boolean(
      this.perfil.whatsapp ||
        this.perfil.instagram ||
        this.perfil.facebook ||
        this.perfil.tiktok ||
        this.perfil.enlaceLive,
    );
  }

  tieneModalidadesEntrega(): boolean {
    const m = this.perfil?.modalidadesEntrega;
    if (!m) return false;
    return Boolean(m.local?.activo || m.encomienda?.activo || m.puntoComun?.activo);
  }

  obtenerFotoLocal(): string {
    const foto = String(this.perfil?.modalidadesEntrega?.local?.fotoUrl || '').trim();
    if (!foto || this.fotoLocalError) return '';
    if (
      foto.startsWith('http://') ||
      foto.startsWith('https://') ||
      foto.startsWith('/') ||
      foto.startsWith('data:')
    ) {
      return foto;
    }
    return `https://${foto}`;
  }

  obtenerEnlaceGoogleMaps(valor: string): string {
    const limpio = String(valor || '').trim();
    if (!limpio) return '';
    if (limpio.startsWith('http://') || limpio.startsWith('https://')) return limpio;
    if (
      limpio.includes('maps.google') ||
      limpio.includes('goo.gl/maps') ||
      limpio.includes('maps.app.goo.gl')
    ) {
      return `https://${limpio}`;
    }
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(limpio)}`;
  }

  mostrarFecha(fecha: any) {
    if (!fecha) {
      return 'Sin fecha';
    }

    const fechaObjeto = new Date(fecha);

    if (Number.isNaN(fechaObjeto.getTime())) {
      return 'Sin fecha';
    }

    return fechaObjeto.toLocaleString('es-HN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
}
