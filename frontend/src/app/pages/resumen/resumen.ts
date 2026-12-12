import { ChangeDetectorRef, Component, OnDestroy, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { Subscription } from 'rxjs';

import { AuthService } from '../../services/auth.service';
import { LiveService } from '../../services/live.service';
import { fechaHonduras, FiltrosResumen, ResumenService } from '../../services/resumen.service';
import { ToastService } from '../../services/toast.service';
import { PageHeaderComponent } from '../../shared/ui/page-header/page-header';
import { PaginationComponent, paginarLista } from '../../shared/ui/pagination/pagination';
import { BadgeTone, StatusBadgeComponent } from '../../shared/ui/status-badge/status-badge';

export type OrdenComparativaLives = 'recientes' | 'ventas' | 'pedidos' | 'pendiente';

export interface FilaComparativaLive {
  id: string;
  nombre: string;
  estado: string;
  fechaTexto: string;
  ts: number;
  pedidos: number;
  totalVendido: number;
  totalPagado: number;
  pendientePago: number;
  porcentajeCobrado: number;
}

export interface SegmentoDonut {
  clave: string;
  etiqueta: string;
  valor: number;
  porcentaje: number;
  textoValor: string;
  detalle: string;
  color: string;
  dashArray: string;
  dashOffset: number;
  filtroRuta?: string;
  accionTexto?: string;
}

export interface EtapaEmbudoResumen {
  paso: string;
  titulo: string;
  subtitulo: string;
  cantidadTexto: string;
  porcentaje: number;
  tono: 'neutral' | 'brand' | 'success';
}

const DONUT_RADIO = 48;
const DONUT_CIRC = 2 * Math.PI * DONUT_RADIO;

@Component({
  selector: 'app-resumen',
  imports: [
    FormsModule,
    RouterModule,
    PageHeaderComponent,
    PaginationComponent,
    StatusBadgeComponent,
  ],
  templateUrl: './resumen.html',
  styleUrl: './resumen.css',
})
export class Resumen implements OnInit, OnDestroy {
  lives: any[] = [];
  liveId = 'todos';
  resumen: any = null;
  mensaje = '';
  error = '';
  cargando = false;
  exportando = false;
  desde = '';
  hasta = '';
  periodo = 'todo';
  mes = fechaHonduras().slice(0,7);
  filtrosAplicados: FiltrosResumen | null = null;
  private consultaSub?: Subscription;
  private descargaSub?: Subscription;
  private livesSub?: Subscription;

  segmentoFinanzasHover: string | null = null;
  segmentoEntregasHover: string | null = null;

  busquedaLive = '';
  filtroEstadoLive = 'todos';
  ordenLives: OrdenComparativaLives = 'ventas';
  soloConVentas = false;
  paginaLives = 1;
  porPaginaLives = 8;

  private readonly toast = inject(ToastService);
  private routeSub?: Subscription;
  private fragmentSub?: Subscription;

  indicadores: any = null;

  get porcentajeCobrado(): number {
    return this.resumen?.porcentajeCobrado ?? 0;
  }

  get porcentajeEntregado(): number {
    return this.resumen?.porcentajeEntregado ?? 0;
  }

  get ticketPromedio(): number {
    return this.resumen?.ticketPromedio ?? 0;
  }

  private armarArcosDonut(
    crudos: Omit<SegmentoDonut, 'porcentaje' | 'dashArray' | 'dashOffset'>[],
    totalBase: number,
  ): SegmentoDonut[] {
    if (totalBase <= 0) return [];
    let acumulado = 0;
    return crudos
      .filter((s) => s.valor > 0)
      .map((s) => {
        const fraccion = s.valor / totalBase;
        const longitud = fraccion * DONUT_CIRC;
        const offset = -acumulado;
        acumulado += longitud;
        return {
          ...s,
          porcentaje: Math.round(fraccion * 100),
          dashArray: `${longitud.toFixed(2)} ${Math.max(0, DONUT_CIRC - longitud).toFixed(2)}`,
          dashOffset: Number(offset.toFixed(2)),
        };
      });
  }

  get segmentosFinanzas(): SegmentoDonut[] {
    if (!this.resumen) return [];
    const vendido = Number(this.resumen.totalVendido) || 0;
    const pagado = Number(this.resumen.totalPagado) || 0;
    const pendiente = Number(this.resumen.totalPendientePago) || 0;
    const totalPedidos = Number(this.resumen.totalPedidos) || 0;
    const pendPedidos = Number(this.resumen.pedidosPendientesPago) || 0;
    const pagadosPedidos = this.resumen.pedidosPagados ?? Math.max(0, totalPedidos - pendPedidos);

    return this.armarArcosDonut(
      [
        {
          clave: 'pagado',
          etiqueta: 'Cobrado',
          valor: pagado,
          textoValor: `L ${this.formatearMonto(pagado)}`,
          detalle: `${pagadosPedidos} ${pagadosPedidos === 1 ? 'pedido' : 'pedidos'}`,
          color: '#157347',
        },
        {
          clave: 'pendiente',
          etiqueta: 'Por cobrar',
          valor: pendiente,
          textoValor: `L ${this.formatearMonto(pendiente)}`,
          detalle: `${pendPedidos} ${pendPedidos === 1 ? 'pedido' : 'pedidos'}`,
          color: '#c96a1b',
          filtroRuta: 'por-cobrar',
          accionTexto: 'Cobrar →',
        },
      ],
      vendido,
    );
  }

  get centroDonutFinanzas(): { valor: string; etiqueta: string } {
    if (this.segmentoFinanzasHover) {
      const activo = this.segmentosFinanzas.find((s) => s.clave === this.segmentoFinanzasHover);
      if (activo) {
        return { valor: `${activo.porcentaje}%`, etiqueta: activo.etiqueta };
      }
    }
    return { valor: `${this.porcentajeCobrado}%`, etiqueta: 'Cobrado' };
  }

  get segmentosEntregas(): SegmentoDonut[] {
    if (!this.resumen) return [];
    const total = Number(this.resumen.totalPedidos) || 0;
    const m = this.resumen.modalidadesEntrega || {
      entregados: Number(this.resumen.totalEntregados) || 0,
      local: 0,
      puntoComun: 0,
      encomienda: 0,
      sinProgramar: Number(this.resumen.totalPendienteEntrega) || 0,
    };

    return this.armarArcosDonut(
      [
        {
          clave: 'entregados',
          etiqueta: 'Entregados',
          valor: Number(m.entregados) || 0,
          textoValor: `${m.entregados}`,
          detalle: 'Entrega registrada',
          color: '#157347',
        },
        {
          clave: 'local',
          etiqueta: 'Local propio',
          valor: Number(m.local) || 0,
          textoValor: `${m.local}`,
          detalle: 'Listos para retiro',
          color: '#0d6b53',
          filtroRuta: 'por-entregar',
        },
        {
          clave: 'puntoComun',
          etiqueta: 'Punto en común',
          valor: Number(m.puntoComun) || 0,
          textoValor: `${m.puntoComun}`,
          detalle: 'En jornada grupal',
          color: '#25638a',
          filtroRuta: 'por-entregar',
        },
        {
          clave: 'encomienda',
          etiqueta: 'Encomienda',
          valor: Number(m.encomienda) || 0,
          textoValor: `${m.encomienda}`,
          detalle: 'Envío individual',
          color: '#6d597a',
          filtroRuta: 'por-entregar',
        },
        {
          clave: 'sinProgramar',
          etiqueta: 'Sin programar',
          valor: Number(m.sinProgramar) || 0,
          textoValor: `${m.sinProgramar}`,
          detalle: 'Falta asignar entrega',
          color: '#c96a1b',
          filtroRuta: 'por-entregar',
          accionTexto: 'Programar →',
        },
      ],
      total,
    );
  }

  get centroDonutEntregas(): { valor: string; etiqueta: string } {
    if (this.segmentoEntregasHover) {
      const activo = this.segmentosEntregas.find((s) => s.clave === this.segmentoEntregasHover);
      if (activo) {
        return { valor: `${activo.valor}`, etiqueta: activo.etiqueta };
      }
    }
    return { valor: `${this.porcentajeEntregado}%`, etiqueta: 'Entregado' };
  }

  get etapasEmbudo(): EtapaEmbudoResumen[] {
    if (!this.resumen) return [];
    const total = Number(this.resumen.totalPedidos) || 0;
    const base = Math.max(1, total);
    const programados =
      this.resumen.entregasProgramadas ?? Number(this.resumen.totalEntregados || 0);
    const pagados =
      this.resumen.pedidosPagados ??
      Math.max(0, total - Number(this.resumen.pedidosPendientesPago || 0));
    const cerrados =
      this.resumen.matrizOperativa?.cerrados?.pedidos ??
      0;

    return [
      {
        paso: '01',
        titulo: 'Pedidos capturados',
        subtitulo: `L ${this.formatearMonto(this.resumen.totalVendido)} en total`,
        cantidadTexto: `${total}`,
        porcentaje: total > 0 ? 100 : 0,
        tono: 'neutral',
      },
      {
        paso: '02',
        titulo: 'Entrega coordinada',
        subtitulo: 'Con modalidad lista o ya entregados',
        cantidadTexto: `${programados} de ${total}`,
        porcentaje: total > 0 ? Math.round((programados / base) * 100) : 0,
        tono: 'brand',
      },
      {
        paso: '03',
        titulo: 'Pago confirmado',
        subtitulo: `L ${this.formatearMonto(this.resumen.totalPagado)} registrados como pagados`,
        cantidadTexto: `${pagados} de ${total}`,
        porcentaje: total > 0 ? Math.round((pagados / base) * 100) : 0,
        tono: 'brand',
      },
      {
        paso: '04',
        titulo: 'Pedidos completos',
        subtitulo: 'Pagados y entregados al cliente',
        cantidadTexto: `${cerrados} de ${total}`,
        porcentaje: total > 0 ? Math.round((cerrados / base) * 100) : 0,
        tono: 'success',
      },
    ];
  }

  get matrizTarjetas() {
    const m = this.resumen?.matrizOperativa || {
      cerrados: { pedidos: 0, monto: 0 },
      pagadosPorEntregar: { pedidos: 0, monto: 0 },
      porCobrarYEntregar: { pedidos: 0, monto: 0 },
      entregadosPorCobrar: { pedidos: 0, monto: 0 },
    };
    return {
      cerrados: m.cerrados,
      pagadosPorEntregar: m.pagadosPorEntregar,
      porCobrarYEntregar: m.porCobrarYEntregar,
      entregadosPorCobrar: m.entregadosPorCobrar,
    };
  }

  get comparativaLivesBase(): FilaComparativaLive[] {
    return (this.indicadores?.comparativa || []).map((fila: any) => ({
      id: fila.id,
      nombre: fila.nombre || 'Transmisión',
      estado: fila.estado,
      fechaTexto: this.formatearFechaCorta(fila.fecha),
      ts: +new Date(fila.fecha || 0) || 0,
      pedidos: fila.totalPedidos,
      totalVendido: fila.totalVendido,
      totalPagado: fila.totalPagado,
      pendientePago: fila.totalPendientePago,
      porcentajeCobrado: fila.porcentajeCobrado,
    }));
  }

  get maxVentaComparativa(): number {
    return Math.max(1, ...this.comparativaLivesBase.map((f) => f.totalVendido));
  }

  get comparativaLivesFiltrada(): FilaComparativaLive[] {
    const q = this.busquedaLive.trim().toLowerCase();

    const filtradas = this.comparativaLivesBase.filter((fila) => {
      if (this.soloConVentas && fila.totalVendido <= 0) return false;
      if (this.filtroEstadoLive !== 'todos' && fila.estado !== this.filtroEstadoLive) return false;
      if (q && !fila.nombre.toLowerCase().includes(q)) return false;
      return true;
    });

    return filtradas.sort((a, b) => {
      switch (this.ordenLives) {
        case 'ventas':
          return b.totalVendido - a.totalVendido || b.ts - a.ts;
        case 'pedidos':
          return b.pedidos - a.pedidos || b.totalVendido - a.totalVendido;
        case 'pendiente':
          return b.pendientePago - a.pendientePago || b.totalVendido - a.totalVendido;
        default:
          return b.ts - a.ts;
      }
    });
  }

  get paginacionComparativa() {
    return paginarLista(this.comparativaLivesFiltrada, this.paginaLives, this.porPaginaLives);
  }

  get hayFiltrosComparativa(): boolean {
    return (
      Boolean(this.busquedaLive.trim()) ||
      this.filtroEstadoLive !== 'todos' ||
      this.soloConVentas
    );
  }

  anchoBarraComparativa(monto: number): number {
    if (monto <= 0) return 0;
    return Math.max(4, Math.round((monto / this.maxVentaComparativa) * 100));
  }

  reiniciarPaginaComparativa() {
    this.paginaLives = 1;
  }

  limpiarFiltrosComparativa() {
    this.busquedaLive = '';
    this.filtroEstadoLive = 'todos';
    this.soloConVentas = false;
    this.paginaLives = 1;
  }

  seleccionarDesdeComparativa(id: string) {
    this.liveId = id;
    this.consultarResumen();
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  seleccionarModalidadRapida(id: string) {
    this.liveId = id;
    this.consultarResumen();
  }

  obtenerTonoEstadoLive(estado: string): BadgeTone {
    switch (estado) {
      case 'activo':
        return 'live';
      case 'finalizado':
        return 'success';
      case 'pausado':
        return 'warning';
      case 'cancelado':
        return 'danger';
      default:
        return 'neutral';
    }
  }

  obtenerEtiquetaEstadoLive(estado: string): string {
    switch (estado) {
      case 'activo':
        return 'En vivo';
      case 'finalizado':
        return 'Finalizado';
      case 'pausado':
        return 'Pausado';
      case 'cancelado':
        return 'Cancelado';
      default:
        return 'Programado';
    }
  }

  formatearMonto(valor: number): string {
    const numero = Number(valor) || 0;
    return numero.toLocaleString('es-HN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  constructor(
    private authService: AuthService,
    private liveService: LiveService,
    private resumenService: ResumenService,
    private route: ActivatedRoute,
    private router: Router,
    private detectorCambios: ChangeDetectorRef,
  ) {}

  ngOnInit() {
    this.listarLives();

    this.routeSub = this.route.queryParamMap.subscribe((params) => {
      const liveParam = params.get('liveId');
      this.liveId = liveParam || 'todos';
      this.desde = params.get('desde') || '';this.hasta = params.get('hasta') || '';
      this.periodo = this.desde || this.hasta ? 'personalizado' : 'todo';
      this.consultarResumen(true);
    });

    this.fragmentSub = this.route.fragment.subscribe((fragment) => {
      if (fragment === 'comparativa-lives' && typeof document !== 'undefined') {
        setTimeout(() => {
          document.getElementById('comparativa-lives')?.scrollIntoView({ behavior: 'smooth' });
        }, 120);
      }
    });
  }

  ngOnDestroy() {
    this.consultaSub?.unsubscribe();this.descargaSub?.unsubscribe();this.livesSub?.unsubscribe();
    this.routeSub?.unsubscribe();
    this.fragmentSub?.unsubscribe();
  }

  listarLives() {
    this.error = '';

    this.livesSub = this.liveService.listarLives().subscribe({
      next: (respuesta: any) => {
        this.lives = Array.isArray(respuesta) ? respuesta : [];
        this.detectorCambios.detectChanges();
      },
      error: (error) => {
        this.error = error.error?.mensaje || 'Error al listar Lives';
        this.detectorCambios.detectChanges();
      },
    });
  }

  get filtros(): FiltrosResumen { return {liveId:this.liveId, ...(this.desde?{desde:this.desde}:{}), ...(this.hasta?{hasta:this.hasta}:{})}; }
  get filtrosPendientes(): boolean { return JSON.stringify(this.filtros) !== JSON.stringify(this.filtrosAplicados); }
  get distribucionReservas() {
    const r=this.indicadores?.reservas;
    return [['pendiente','Pendientes'],['confirmada','Aceptadas por la tienda'],['pagada','Pagadas'],['comprobante_en_revision','Comprobante en revisión'],['comprobante_rechazado','Comprobante rechazado'],['expirada','Vencidas'],['cancelada','Canceladas'],['rechazada','Rechazadas']].map(([estado,etiqueta])=>({estado,etiqueta,cantidad:r?.estados?.[estado]||0,porcentaje:r?.total?Math.round((r.estados?.[estado]||0)/r.total*100):0}));
  }
  aplicarPeriodo() {
    if(this.periodo==='todo'){this.desde='';this.hasta='';}
    else if(this.periodo==='primera' || this.periodo==='segunda') {
      if(!/^\d{4}-\d{2}$/.test(this.mes))return;
      const [year,month]=this.mes.split('-').map(Number);
      const last=new Date(Date.UTC(year,month,0)).getUTCDate();
      this.desde=this.mes+(this.periodo==='primera'?'-01':'-16');
      this.hasta=this.mes+'-'+(this.periodo==='primera'?'15':String(last));
    }
    this.consultarResumen(true);
  }
  cargarComparativa(silencioso=true) {
    this.consultaSub?.unsubscribe();this.descargaSub?.unsubscribe();this.exportando=false;
    this.indicadores=null;this.resumen=null;this.cargando=true;
    const filtros={...this.filtros};
    this.consultaSub=this.resumenService.obtenerIndicadores(filtros).subscribe({
      next: respuesta=>{this.indicadores=respuesta;this.resumen=respuesta.resumen||null;this.filtrosAplicados=filtros;this.cargando=false;
        if(!silencioso)this.toast.exito('Resumen actualizado');this.detectorCambios.detectChanges();},
      error: error=>{this.indicadores=null;this.resumen=null;this.cargando=false;this.error=error.error?.mensaje||'No se pudo consultar el resumen. Inténtalo de nuevo.';this.detectorCambios.detectChanges();}
    });
  }
  consultarResumen(silencioso=false) {
    this.mensaje='';this.error='';this.segmentoFinanzasHover=null;this.segmentoEntregasHover=null;
    if(!this.liveId){this.error='Selecciona un origen o LIVE';return;}
    if(Boolean(this.desde)!==Boolean(this.hasta) || (this.desde && this.desde>this.hasta)) {
      this.consultaSub?.unsubscribe();this.cargando=false;this.resumen=null;this.indicadores=null;
      this.error='Indica una fecha inicial y final válidas, en ese orden.';return;
    }
    this.cargarComparativa(silencioso);
  }
  exportarPedidos() {
    if(!this.filtrosAplicados || this.filtrosPendientes || this.cargando || this.exportando || !this.resumen)return;
    this.exportando=true;this.error='';
    this.descargaSub=this.resumenService.exportarPedidos({...this.filtrosAplicados}).subscribe({
      next: blob=>{const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download='pedidos-mio.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),0);this.exportando=false;this.toast.exito('CSV de pedidos descargado');this.detectorCambios.detectChanges();},
      error:()=>{this.exportando=false;this.error='No se pudo exportar el reporte. Inténtalo de nuevo.';this.detectorCambios.detectChanges();}
    });
  }

  limpiarResumen() {
    this.liveId = 'todos';this.periodo='todo';this.desde='';this.hasta='';
    this.mensaje = '';
    this.error = '';
    this.consultarResumen(true);
  }

  cerrarSesion() {
    this.authService.logout();
  }

  private formatearFechaCorta(fecha: any): string {
    if (!fecha) return 'Sin fecha';
    const d = new Date(fecha);
    if (Number.isNaN(d.getTime())) return 'Sin fecha';
    return d.toLocaleDateString('es-HN', {
      timeZone: 'America/Tegucigalpa',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }
}
