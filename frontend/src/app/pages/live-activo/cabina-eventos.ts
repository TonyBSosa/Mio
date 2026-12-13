import {
  Component,
  HostBinding,
  Input,
  OnInit,
  OnDestroy,
  ChangeDetectorRef,
  inject,
  Output,
  EventEmitter,
  ViewChild,
  ElementRef,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { Socket } from 'socket.io-client';
import { Observable, Subscription, forkJoin, firstValueFrom } from 'rxjs';
import { TikTokLoginService } from '../../services/tiktok-login.service';
import { CabinaReview, CabinaService, CabinaState } from '../../services/cabina.service';
import { BadgeTone, StatusBadgeComponent } from '../../shared/ui/status-badge/status-badge';
import {
  formatearCentavosHnl,
  formatearMontoEsHn,
  traducirAccionSimulador,
  traducirEstadoConexion,
  traducirTipoComentario,
} from '../../shared/utils/formato-comercial';

export type FiltroSolicitudesCabina = 'todas' | 'por_atender' | 'confirmadas';
export type VistaMovilCabina = 'ambos' | 'solicitudes' | 'chat';

@Component({
  selector: 'mio-cabina-eventos',
  imports: [FormsModule, DatePipe, StatusBadgeComponent],
  templateUrl: './cabina-eventos.html',
  styleUrl: './cabina-eventos.css',
})
export class CabinaEventos implements OnInit, OnDestroy {
  @Input({ required: true }) liveId = '';
  @Output() disponibilidadCambiada = new EventEmitter<void>();
  @Output() estadoCambiado = new EventEmitter<string>();
  @ViewChild('chatFeed') chatFeed?: ElementRef<HTMLElement>;

  private api = inject(CabinaService);
  private tiktok = inject(TikTokLoginService);
  liveConsent = false;
  private cd = inject(ChangeDetectorRef);
  private socket?: Socket;
  private subscriptions = new Subscription();
  private clock?: ReturnType<typeof setInterval>;

  state?: CabinaState;
  disabled = false;
  busy = false;
  error = '';
  now = Date.now();
  autoScroll = true;
  filtroSolicitudes: FiltroSolicitudesCabina = 'todas';
  vistaMovil: VistaMovilCabina = 'ambos';
  confirmandoAccionKey = '';

  username = 'ana.demo';
  text = 'Mío BLUSA-01';
  handle = 'demo.local';
  controlledUserId = '7700000000000000002';
  private controlledId = BigInt(Date.now()) * 1000n;

  readonly accionesSimulador = [
    'viewers',
    'like',
    'gift',
    'follow',
    'disconnect',
    'reconnect',
    'error',
    'end',
  ];

  paymentReceived: Record<string, boolean> = {};
  claimEvidence: Record<string, string> = {};
  claimVerified: Record<string, boolean> = {};
  reviewProducts: Record<string, string> = {};
  enabledProducts: Record<string, boolean> = {};
  private lastEvent?: { id: string; type: string; username: string; content: string };

  @HostBinding('class.cabina-cargando') get cargandoInicial() {
    return !this.state && !this.disabled && !this.error;
  }

  ngOnInit() {
    this.load(true);
    this.clock = setInterval(() => {
      this.now = Date.now();
      this.cd.markForCheck();
    }, 1000);
  }

  ngOnDestroy() {
    this.socket?.removeAllListeners();
    this.socket?.disconnect();
    this.subscriptions.unsubscribe();
    if (this.clock) clearInterval(this.clock);
  }

  get featured() {
    return this.state?.catalogo.find((p) => p._id === this.state?.config.destacadoId);
  }

  get duration() {
    const seconds = this.state?.startedAt
      ? Math.max(0, Math.floor((this.now - Date.parse(this.state.startedAt)) / 1000))
      : 0;
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  }

  get comments() {
    const rows = this.state?.comments || [];
    return this.autoScroll ? [...rows].reverse() : rows;
  }

  get disponiblesEnCabinaCount(): number {
    return (this.state?.catalogo || []).filter(
      (p) => p.disponible !== false && p.disponibilidad !== 'reservada' && p.disponibilidad !== 'vendida',
    ).length;
  }

  esPorAtender(r: CabinaReview): boolean {
    if (r.solicitudId && r.estado === 'pendiente') return true;
    if (!r.solicitudId && !r.revisada && (r.tipo === 'ambigua' || r.tipo === 'inexistente')) {
      return true;
    }
    return false;
  }

  get pendientesAtencionCount(): number {
    return (this.state?.solicitudes || []).filter((r) => this.esPorAtender(r)).length;
  }

  get confirmadasCabinaCount(): number {
    return (this.state?.solicitudes || []).filter(
      (r) => r.estado === 'confirmada' || r.estado === 'pagada' || Boolean(r.pedidoId),
    ).length;
  }

  get solicitudesFiltradas(): CabinaReview[] {
    const todas = this.state?.solicitudes || [];
    if (this.filtroSolicitudes === 'por_atender') {
      return todas.filter((r) => this.esPorAtender(r));
    }
    if (this.filtroSolicitudes === 'confirmadas') {
      return todas.filter(
        (r) => r.estado === 'confirmada' || r.estado === 'pagada' || Boolean(r.pedidoId),
      );
    }
    return todas;
  }

  estadoConexionTexto(estado?: string): string {
    return traducirEstadoConexion(estado);
  }

  tonoConexion(estado?: string): BadgeTone {
    if (estado === 'connected') return 'success';
    if (estado === 'connecting' || estado === 'reconnecting') return 'warning';
    if (estado === 'error') return 'danger';
    return 'neutral';
  }

  etiquetaSimulador(tipo: string): string {
    return traducirAccionSimulador(tipo);
  }

  etiquetaTipoChat(tipo?: string): string {
    return traducirTipoComentario(tipo);
  }

  etiquetaDisponibilidad(disp?: string): string {
    if (!disp || disp === 'disponible') return 'Disponible';
    if (disp === 'vendida' || disp === 'vendido') return 'Vendido';
    return 'Apartado';
  }

  etiquetaSolicitud(r: CabinaReview): string {
    if (r.pedidoId || r.estado === 'pagada') return 'Cobro registrado';
    if (r.estado === 'confirmada' && r.compradorConfirmadoEn) {
      return 'Confirmada por comprador';
    }
    if (r.estado === 'confirmada') return 'Reservada';
    if (r.estado === 'pendiente') return 'Pendiente de aceptar';
    if (r.estado === 'cancelada') return 'Cancelada';
    if (r.estado === 'expirada') return 'Vencida';
    if (r.estado === 'rechazada') return 'Rechazada';
    if (r.revisada && !r.solicitudId) return 'Descartada';
    if (r.tipo === 'ambigua') return 'Mensaje ambiguo · Revisar';
    if (r.tipo === 'inexistente') return 'Código no hallado · Revisar';
    if (r.tipo === 'agotado') return 'Sin stock disponible';
    if (r.tipo === 'duplicada') return 'Solicitud duplicada';
    return traducirTipoComentario(r.tipo);
  }

  tonoSolicitud(r: CabinaReview): BadgeTone {
    if (r.pedidoId || r.estado === 'pagada') return 'success';
    if (r.estado === 'confirmada') return 'brand';
    if (this.esPorAtender(r)) return 'warning';
    if (r.estado === 'cancelada' || r.estado === 'rechazada' || r.tipo === 'agotado') {
      return 'danger';
    }
    return 'neutral';
  }

  monedaCentavos(centavos?: number): string {
    return formatearCentavosHnl(centavos, false);
  }

  monedaLempiras(valor?: number): string {
    return formatearMontoEsHn(valor);
  }

  pedirConfirmacionUi(key: string) {
    this.confirmandoAccionKey = key;
  }

  cancelarConfirmacionUi() {
    this.confirmandoAccionKey = '';
  }

  sendControlled() {
    this.run(
      this.api.action(this.liveId, 'controlled', {
        id: String(++this.controlledId),
        userId: this.controlledUserId,
        username: this.username,
        content: this.text,
        type: 'comment',
      }),
    );
  }

  traditional(id: string, accion: string) {
    this.confirmandoAccionKey = '';
    this.run(
      this.api.action(this.liveId, 'traditional/' + id, {
        accion,
        pagoRecibido: this.paymentReceived[id] === true,
      }),
    );
  }

  reviewClaim(id: string, accion: string) {
    this.confirmandoAccionKey = '';
    this.run(
      this.api.action(this.liveId, 'claims/' + id, {
        accion,
        verificacionIndependiente: this.claimVerified[id] === true,
        evidencia: this.claimEvidence[id] || '',
      }),
    );
  }

  load(initial = false) {
    this.subscriptions.add(
      this.api.state(this.liveId).subscribe({
        next: (s) => {
          this.receive(s);
          this.disabled = false;
          this.error = '';
          if (initial) {
            this.handle = s.config.handle || 'demo.local';
            for (const p of s.config.productosIds || []) this.enabledProducts[p] = true;
            this.socket = this.api.watch(
              this.liveId,
              (state) => this.receive(state),
              (e) => {
                this.error = e;
                this.cd.markForCheck();
              },
            );
          }
        },
        error: (e) => {
          this.disabled = [403, 404, 503].includes(e.status);
          this.error = e.error?.mensaje || 'No se pudo consultar la Cabina';
          this.cd.markForCheck();
        },
      }),
    );
  }

  receive(s: CabinaState) {
    const previousLive = this.state?.estadoLive;
    const old = this.state?.stats.reservas;
    this.state = s;
    if (previousLive && previousLive !== s.estadoLive) this.estadoCambiado.emit(s.estadoLive);
    if (old !== undefined && old !== s.stats.reservas) this.disponibilidadCambiada.emit();
    this.error = '';
    this.cd.markForCheck();
    if (this.autoScroll && this.chatFeed) this.chatFeed.nativeElement.scrollTop = 0;
  }

  run(request: Observable<unknown>) {
    if (this.busy) return;
    this.busy = true;
    this.error = '';
    this.subscriptions.add(
      request.subscribe({
        next: () => {
          this.busy = false;
          this.load();
          this.disponibilidadCambiada.emit();
        },
        error: (e) => {
          this.busy = false;
          this.error =
            e.error?.mensaje || 'El servidor no confirmó la acción. Actualiza antes de repetirla.';
          this.cd.markForCheck();
        },
      }),
    );
  }

  async connect() {
    if (this.state?.observationOnly) {
      if (!this.liveConsent || this.busy) return;
      if (this.state.profileRequired) {
        this.busy=true;this.error='';
        try {
          await this.tiktok.authorizeLiveProfile(this.liveConsent);
          this.receive(await firstValueFrom(this.api.action(this.liveId,'connect',{consentimiento:true})));
        } catch (e:unknown) {
          const error=e as {error?:{mensaje?:string};message?:string};
          this.error=error.error?.mensaje || error.message || 'No se pudo autorizar tu perfil TikTok.';
        } finally {this.busy=false;this.cd.markForCheck();}
        return;
      }
      this.run(this.api.action(this.liveId,'connect',{consentimiento:true}));return;
    }
    this.run(this.api.action(this.liveId, 'connect'));
  }

  disconnect() {
    this.run(this.api.action(this.liveId, 'disconnect'));
  }

  config(body: object) {
    this.run(this.api.config(this.liveId, body));
  }

  saveProducts() {
    this.config({
      productosIds: Object.keys(this.enabledProducts).filter((p) => this.enabledProducts[p]),
    });
  }

  send() {
    this.lastEvent = {
      id: crypto.randomUUID(),
      type: 'comment',
      username: this.username,
      content: this.text,
    };
    this.run(this.api.action(this.liveId, 'simulate', this.lastEvent));
  }

  repeat() {
    if (this.lastEvent) this.run(this.api.action(this.liveId, 'simulate', this.lastEvent));
  }

  concurrent() {
    this.run(
      forkJoin(
        ['ana.demo', 'bea.demo'].map((username) =>
          this.api.action(this.liveId, 'simulate', {
            id: crypto.randomUUID(),
            type: 'comment',
            username,
            content: this.text,
          }),
        ),
      ),
    );
  }

  simulate(type: string) {
    this.confirmandoAccionKey = '';
    this.run(
      this.api.action(this.liveId, 'simulate', { type, value: type === 'viewers' ? 25 : 1 }),
    );
  }

  decide(id: string, accion: string) {
    this.confirmandoAccionKey = '';
    this.run(this.api.action(this.liveId, `requests/${id}`, { accion }));
  }

  review(id: string, accion: string) {
    this.confirmandoAccionKey = '';
    this.run(
      this.api.action(this.liveId, `reviews/${id}`, {
        accion,
        ...(accion === 'revisar' ? { productoId: this.reviewProducts[id] } : {}),
      }),
    );
  }
}
