import { BuyerLiveLink } from '../../shared/buyer-live-link/buyer-live-link';
import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnChanges,
  SimpleChanges,
  inject,
  ChangeDetectorRef,
  DestroyRef,
  ViewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  CarritoService,
  GrupoCompras,
  ReservaLinea,
} from '../../services/carrito.service';
import { ComprobantesReserva } from '../../shared/comprobantes-reserva/comprobantes-reserva';
import { ModalComponent } from '../../shared/ui/modal/modal';
import { BadgeTone, StatusBadgeComponent } from '../../shared/ui/status-badge/status-badge';
import {
  formatearCentavosHnl,
  formatearMontoEsHn,
} from '../../shared/utils/formato-comercial';

export type PestanaComprasComprador = 'activas' | 'por_pagar' | 'bolsa' | 'historial';

@Component({
  selector: 'mio-compras-tienda',
  imports: [
    FormsModule,
    ComprobantesReserva,
    DatePipe,
    ModalComponent,
    StatusBadgeComponent,
    BuyerLiveLink,
  ],
  templateUrl: './compras-tienda.html',
  styleUrl: './compras-tienda.css',
})
export class ComprasTienda implements OnChanges {
  @Input() open = false;
  @Input() vendedorId = '';
  @Input() tiendaActualNombre = '';
  @Input() bag: any[] = [];
  @Input() fotosMapa: Record<string, string> = {};
  @Output() closed = new EventEmitter<void>();
  @Output() solicitar = new EventEmitter<any>();
  @Output() quitar = new EventEmitter<string>();

  private api = inject(CarritoService);
  private router = inject(Router, { optional: true });
  private cd = inject(ChangeDetectorRef);
  private destroy = inject(DestroyRef);

  groups: GrupoCompras[] = [];
  pagoEnCurso: { grupo: GrupoCompras; reserva: ReservaLinea } | null = null;
  @ViewChild(ComprobantesReserva) comprobantes?: ComprobantesReserva;
  busy = false;
  error = '';
  message = '';
  activeTab: PestanaComprasComprador = 'activas';
  confirmandoCancelarKey = '';
  fotosRotas = new Set<string>();
  private tabElegidaManual = false;

  ngOnChanges(changes: SimpleChanges) {
    if (changes['vendedorId']) {
      this.pagoEnCurso = null;
      this.groups = [];
      this.confirmandoCancelarKey = '';
      this.tabElegidaManual = false;
    }
    if (changes['open']) this.pagoEnCurso = null;
    if (this.open && (changes['open'] || changes['vendedorId'])) {
      this.tabElegidaManual = false;
      this.load();
    }
  }

  get gruposOrdenados(): GrupoCompras[] {
    return [...this.groups].sort((a, b) => {
      const aActual = String(a.vendedorId) === String(this.vendedorId) ? 0 : 1;
      const bActual = String(b.vendedorId) === String(this.vendedorId) ? 0 : 1;
      if (aActual !== bActual) return aActual - bActual;
      return String(a.tienda || '').localeCompare(String(b.tienda || ''), 'es');
    });
  }

  reservasPendientesPago(g: GrupoCompras): ReservaLinea[] {
    return g.reservas.filter(
      (r) =>
        r.estado === 'confirmada' ||
        r.estado === 'comprobante_en_revision' ||
        r.estado === 'comprobante_rechazado',
    );
  }

  subtotalCentavos(lineas: ReservaLinea[]): number {
    return lineas.reduce((acc, r) => acc + (Number(r.precioCentavos) || 0), 0);
  }

  get totalActivasCount(): number {
    return this.groups.reduce(
      (acc, g) => acc + g.solicitudesPendientes.length,
      0,
    );
  }

  get totalPorPagarCount(): number {
    return this.groups.reduce((acc, g) => acc + this.reservasPendientesPago(g).length, 0);
  }

  get totalHistorialCount(): number {
    return this.groups.reduce((acc, g) => acc + g.historico.length, 0);
  }

  get totalPorPagarCentavos(): number {
    return this.groups.reduce(
      (acc, g) => acc + this.subtotalCentavos(this.reservasPendientesPago(g)),
      0,
    );
  }

  get totalReservasActivasCentavos(): number {
    return this.groups.reduce((acc, g) => acc + (Number(g.totalActivoCentavos) || 0), 0);
  }

  cambiarPestana(tab: PestanaComprasComprador) {
    this.activeTab = tab;
    this.tabElegidaManual = true;
    this.confirmandoCancelarKey = '';
  }

  onTabKeydown(event: KeyboardEvent, idx: number) {
    const orden: PestanaComprasComprador[] = ['activas', 'por_pagar', 'bolsa', 'historial'];
    let sig = -1;
    if (event.key === 'ArrowRight') sig = (idx + 1) % orden.length;
    else if (event.key === 'ArrowLeft') sig = (idx - 1 + orden.length) % orden.length;
    if (sig !== -1) {
      event.preventDefault();
      this.cambiarPestana(orden[sig]);
      const btn =
        typeof document !== 'undefined'
          ? document.getElementById(`buyer-tab-${orden[sig]}`)
          : null;
      btn?.focus();
    }
  }

  private sincronizarPestanaInicial() {
    if (this.tabElegidaManual) return;
    if (this.totalActivasCount > 0) this.activeTab = 'activas';
    else if (this.totalPorPagarCount > 0) this.activeTab = 'por_pagar';
    else if (this.bag.length > 0) this.activeTab = 'bolsa';
    else if (this.totalHistorialCount > 0) this.activeTab = 'historial';
    else this.activeTab = 'activas';
  }

  etiqueta(estado: string): string {
    return (
      (
        {
          reserva_activa: 'Confirmada · Pendiente de pago',
          pendiente_pago: 'Confirmada · Pendiente de pago',
          pendiente: 'Solicitud en revisión',
          confirmada: 'Confirmada · Pendiente de pago',
          comprobante_en_revision: 'Comprobante en revisión',
          comprobante_rechazado: 'Comprobante por corregir',
          cancelada: 'Cancelada',
          expirada: 'Vencida',
          rechazada: 'Rechazada',
          pagada: 'Pagada',
        } as Record<string, string>
      )[estado] || 'En gestión'
    );
  }

  tonoEstado(estado: string): BadgeTone {
    switch (estado) {
      case 'pagada':
        return 'success';
      case 'reserva_activa':
      case 'confirmada':
        return 'brand';
      case 'pendiente_pago':
      case 'pendiente':
      case 'comprobante_en_revision':
        return 'warning';
      case 'comprobante_rechazado':
      case 'cancelada':
      case 'rechazada':
        return 'danger';
      default:
        return 'neutral';
    }
  }

  traducirPago(estadoPago?: string): string {
    return estadoPago === 'pagado' ? 'Pagado' : 'Pendiente de pago';
  }

  traducirEntrega(estadoEntrega?: string): string {
    if (!estadoEntrega) return '';
    return estadoEntrega === 'entregado' ? 'Entregado' : 'Por entregar';
  }

  monedaCentavos(centavos?: number | null): string {
    return formatearCentavosHnl(centavos, false);
  }

  monedaLempiras(monto?: number | null): string {
    return formatearMontoEsHn(monto);
  }

  obtenerFotoProducto(productoId?: string, prodBag?: any): string {
    const clave = String(productoId || prodBag?._id || '');
    if (!clave || this.fotosRotas.has(clave)) return '';
    const directa =
      prodBag?.foto || prodBag?.imagen || prodBag?.imagenUrl || prodBag?.urlFoto || '';
    if (directa) {
      return directa.startsWith('http') || directa.startsWith('/') || directa.startsWith('data:')
        ? directa
        : `https://${directa}`;
    }
    return this.fotosMapa[clave] || '';
  }

  marcarFotoRota(clave?: string) {
    if (clave) {
      this.fotosRotas.add(String(clave));
      this.cd.markForCheck();
    }
  }

  load() {
    this.busy = true;
    this.error = '';
    this.confirmandoCancelarKey = '';
    this.api
      .consultar()
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: (r) => {
          this.groups = r.vendedores || [];
          this.busy = false;
          this.sincronizarPestanaInicial();
          this.cd.markForCheck();
        },
        error: (e) => {
          this.busy = false;
          this.groups = [];
          this.error =
            e.status === 503
              ? 'Las reservas acumuladas experimentales no están habilitadas en este entorno. Tus apartados siguen disponibles en Mi perfil.'
              : e.error?.mensaje || 'No pudimos consultar tus compras. Intenta actualizar.';
          this.cd.markForCheck();
        },
      });
  }

  get accionEnCurso() { return this.busy || !!this.comprobantes?.ocupada(); }

  abrirComprobante(grupo: GrupoCompras, reserva: ReservaLinea) {
    if (this.accionEnCurso || !grupo.reservas.some(r => r.reservaId === reserva.reservaId) || !this.reservasPendientesPago(grupo).some(r => r.reservaId === reserva.reservaId)) return;
    this.pagoEnCurso = { grupo, reserva };
    this.error = ''; this.message = '';
    this.cd.markForCheck();
  }
  irAComprobantes() {
    if (this.accionEnCurso) return;
    this.cambiarPestana('por_pagar');
    const opciones = this.gruposOrdenados.flatMap(grupo => this.reservasPendientesPago(grupo).map(reserva => ({ grupo, reserva })));
    if (opciones.length === 1) this.abrirComprobante(opciones[0].grupo, opciones[0].reserva);
  }
  volverACompras() {
    if (this.accionEnCurso) return;
    this.pagoEnCurso = null; this.cambiarPestana('por_pagar'); this.load();
  }
  comprobanteEnviado() {
    this.message = 'Comprobante enviado. El pago está pendiente de revisión de la tienda.';
    this.load();
  }
  cerrar() { if (!this.accionEnCurso) this.closed.emit(); }
  accionComprobante(r: ReservaLinea) {
    return r.estado === 'comprobante_en_revision' ? 'Ver comprobante' : r.estado === 'comprobante_rechazado' ? 'Corregir comprobante' : 'Siguiente: enviar comprobante';
  }
  cancellable(r: ReservaLinea) { return r.estado === 'pendiente' || r.estado === 'confirmada'; }

  solicitarCancelacionUi(key: string) {
    this.confirmandoCancelarKey = key;
  }

  abortarCancelacionUi() {
    this.confirmandoCancelarKey = '';
  }

  navegarRuta(event: Event, ruta: string) {
    this.closed.emit();
    if (this.router) {
      event.preventDefault();
      void this.router.navigateByUrl(ruta);
    }
  }

  cancel(g: GrupoCompras, r: ReservaLinea) {
    this.confirmandoCancelarKey = '';
    this.operate('cancelar', g.vendedorId, [r.reservaId || r.solicitudId!]);
  }

  private operate(action: 'cancelar', seller: string, ids: string[]) {
    if (this.accionEnCurso) return;
    this.busy = true; this.error = ''; this.message = '';
    this.api.operar(action, seller, ids).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: () => { this.busy = false; this.message = 'Cancelación registrada y disponibilidad actualizada.'; this.load(); this.cd.markForCheck(); },
      error: e => { this.busy = false; this.error = e.error?.mensaje || 'El servidor no confirmó la cancelación. Actualiza antes de repetir.'; this.cd.markForCheck(); },
    });
  }
}
