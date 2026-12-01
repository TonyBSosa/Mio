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
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe, DecimalPipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  CarritoService,
  GrupoCompras,
  CompraQuote,
  ReservaLinea,
} from '../../services/carrito.service';
import { ModalComponent } from '../../shared/ui/modal/modal';
@Component({
  selector: 'mio-compras-tienda',
  imports: [FormsModule, DatePipe, DecimalPipe, ModalComponent, BuyerLiveLink],
  templateUrl: './compras-tienda.html',
  styleUrl: './compras-tienda.css',
})
export class ComprasTienda implements OnChanges {
  @Input() open = false;
  @Input() vendedorId = '';
  @Input() bag: any[] = [];
  @Output() closed = new EventEmitter<void>();
  @Output() solicitar = new EventEmitter<any>();
  @Output() quitar = new EventEmitter<string>();
  private api = inject(CarritoService);
  private cd = inject(ChangeDetectorRef);
  private destroy = inject(DestroyRef);
  groups: GrupoCompras[] = [];
  selected: Record<string, boolean> = {};
  quote?: CompraQuote;
  busy = false;
  error = '';
  message = '';
  private previous?: { vendedorId: string; reservaIds: string[] };
  ngOnChanges(changes: SimpleChanges) {
    if (changes['vendedorId']) {
      this.selected = {};
      this.quote = undefined;
      this.previous = undefined;
      this.groups = [];
    }
    if (this.open && (changes['open'] || changes['vendedorId'])) this.load();
  }
  get canRepeat() {
    return !!this.previous;
  }
  etiqueta(estado: string) {
    return ({ reserva_activa: 'Reserva activa', pendiente_pago: 'Pendiente de pago', pendiente: 'Solicitud pendiente',
      confirmada: 'Reservada', comprobante_en_revision: 'Comprobante en revisión', comprobante_rechazado: 'Comprobante por corregir',
      cancelada: 'Cancelada', expirada: 'Vencida', rechazada: 'Rechazada', pagada: 'Pagada' } as Record<string,string>)[estado] || 'Consultar estado';
  }
  load() {
    this.busy = true;
    this.error = '';
    this.api
      .consultar()
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: (r) => {
          this.groups = r.vendedores;
          this.busy = false;
          this.cd.markForCheck();
        },
        error: (e) => {
          this.busy = false;
          this.groups = [];
          this.error =
            e.status === 503
              ? 'Las reservas acumuladas experimentales no están habilitadas. Tus apartados convencionales siguen en Mi perfil.'
              : e.error?.mensaje || 'No pudimos consultar tus compras.';
          this.cd.markForCheck();
        },
      });
  }
  eligible(r: ReservaLinea) {
    return (
      r.estado === 'confirmada' &&
      !r.compradorConfirmadoEn &&
      !!r.venceEn &&
      Date.parse(r.venceEn) > Date.now()
    );
  }
  cancellable(r: ReservaLinea) {
    return r.estado === 'pendiente' || r.estado === 'confirmada';
  }
  selectChanged() {
    this.quote = undefined;
    this.message = '';
  }
  ids(g: GrupoCompras) {
    return g.reservas
      .filter((r) => this.selected[r.reservaId] && this.eligible(r))
      .map((r) => r.reservaId);
  }
  review(g: GrupoCompras) {
    this.operate('revisar', g.vendedorId, this.ids(g));
  }
  confirm() {
    if (this.quote) {
      this.previous = { vendedorId: this.quote.vendedorId, reservaIds: this.quote.reservaIds };
      this.operate('confirmar', this.quote.vendedorId, this.quote.reservaIds);
    }
  }
  repeat() {
    if (this.previous)
      this.operate('confirmar', this.previous.vendedorId, this.previous.reservaIds);
  }
  cancel(g: GrupoCompras, r: ReservaLinea) {
    this.operate('cancelar', g.vendedorId, [r.reservaId || r.solicitudId!]);
  }
  private operate(action: 'revisar' | 'confirmar' | 'cancelar', seller: string, ids: string[]) {
    if (this.busy) return;
    this.busy = true;
    this.error = '';
    this.message = '';
    this.api
      .operar(action, seller, ids)
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: (r) => {
          this.busy = false;
          if (action === 'revisar') this.quote = r;
          else {
            this.quote = undefined;
            this.selected = {};
            this.message =
              action === 'confirmar'
                ? (r.estadosReservas?.some(s => s.estado !== 'confirmada')
                  ? 'Confirmación histórica consultada. Revisa los estados actuales; no reactiva reservas ni registra un pago.'
                  : `Confirmación ${r.repetida ? 'ya registrada' : 'registrada'}. Pendiente de pago; los vencimientos se conservan.`)
                : 'Cancelación registrada.';
            this.load();
          }
          this.cd.markForCheck();
        },
        error: (e) => {
          this.busy = false;
          this.quote = undefined;
          this.error =
            e.error?.mensaje || 'El servidor no confirmó la operación. Actualiza antes de repetir.';
          this.cd.markForCheck();
        },
      });
  }
}
