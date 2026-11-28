import { TitleCasePipe } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, Optional, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { forkJoin, of } from 'rxjs';

import { AuthService } from '../../services/auth.service';
import { ClienteService } from '../../services/cliente.service';
import { LiveService } from '../../services/live.service';
import { PedidoService } from '../../services/pedido.service';
import { PerfilVendedorService } from '../../services/perfil-vendedor.service';
import { ProductoService } from '../../services/producto.service';
import { ToastService } from '../../services/toast.service';
import { ModalComponent } from '../../shared/ui/modal/modal';
import { PageHeaderComponent } from '../../shared/ui/page-header/page-header';
import { PaginationComponent, paginarLista } from '../../shared/ui/pagination/pagination';
import { BadgeTone, StatusBadgeComponent } from '../../shared/ui/status-badge/status-badge';
import { SolicitudesApartado } from '../../shared/solicitudes-apartado/solicitudes-apartado';

import {
  ConfirmarEntregaPayload,
  EntregaDialog,
  PlanEntregaForm,
  PuntoEntregaSugerido,
} from '../../shared/entrega-dialog/entrega-dialog';

const OBJECT_ID_REGEX = /^[a-f0-9]{24}$/i;

export type FiltroOperativoPedidos = '' | 'por-cobrar' | 'por-entregar' | 'entregados';
export type FiltroModalidadEntrega = '' | 'sin_programar' | 'local' | 'punto_comun' | 'encomienda';
export type ModoVistaPedidos = 'articulos' | 'bolsas' | 'jornadas';

export interface BolsaClienteGrupo {
  clave: string;
  clienteId: string;
  clienteNombre: string;
  iniciales: string;
  telefono: string;
  tieneTelefonoValido: boolean;
  pedidos: any[];
  pendientesEntrega: any[];
  listosParaConfirmar: any[];
  sinProgramarCount: number;
  totalImporte: number;
  montoPendientePago: number;
  resumenModalidad: string;
  resumenDetalle: string;
  tonoEntrega: BadgeTone;
  googleMapsUrl: string;
  todosAvisados: boolean;
  algunoAvisado: boolean;
}

export interface JornadaEntregaGrupo {
  clave: string;
  titulo: string;
  subtitulo: string;
  tipo: 'punto_comun' | 'local' | 'encomienda' | 'pendiente';
  tono: BadgeTone;
  fecha?: string;
  googleMapsUrl?: string;
  totalArticulos: number;
  totalBolsas: number;
  bolsas: BolsaClienteGrupo[];
}

@Component({
  selector: 'app-pedidos',
  standalone: true,
  imports: [
    FormsModule,
    RouterModule,
    TitleCasePipe,
    ModalComponent,
    PageHeaderComponent,
    StatusBadgeComponent,
    PaginationComponent,
    SolicitudesApartado,
    EntregaDialog,
  ],
  templateUrl: './pedidos.html',
  styleUrl: './pedidos.css',
})
export class Pedidos implements OnInit {
  entregaPedido: any = null;
  entregaConfirmando = false;
  articulosConfirmandoLote: any[] = [];
  entregaGuardando = false;
  entregaError = '';
  planEntrega: PlanEntregaForm = this.crearPlanEntregaVacio();
  pedidosSeleccionadosLote: string[] = [];
  telefonoRapidoCliente = '';
  guardandoTelefonoCliente = false;
  perfilTienda: any = null;

  modoVista: ModoVistaPedidos = 'articulos';
  filtroModalidadEntrega: FiltroModalidadEntrega = '';

  crearPlanEntregaVacio(tipo: PlanEntregaForm['tipo'] = 'local'): PlanEntregaForm {
    return {
      tipo,
      lugar: '',
      fecha: '',
      googleMapsUrl: '',
      fotoLocalUrl: '',
      horario: '',
      instrucciones: '',
      empresaEnvio: '',
      costoEnvio: '',
      estadoCobroEnvio: 'por_cobrar',
      numeroGuia: '',
    };
  }

  abrirEntrega(pedido: any, confirmar = false, loteExplicito?: any[]) {
    if (this.cargando || this.entregaGuardando) return;
    this.entregaPedido = pedido;
    this.entregaConfirmando = confirmar && this.tieneEntregaCompleta(pedido);
    this.articulosConfirmandoLote = this.entregaConfirmando
      ? (loteExplicito?.length ? loteExplicito : [pedido])
      : [];
    this.entregaError = '';
    this.telefonoRapidoCliente = '';

    const cliente = this.obtenerClienteObjeto(pedido.clienteId);
    const clienteIdStr = String(this.obtenerId(pedido.clienteId) || '');

    if (pedido.planEntrega) {
      const tipoNorm = pedido.planEntrega.tipo === 'zona_comun' ? 'punto_comun' : pedido.planEntrega.tipo;
      this.planEntrega = {
        ...this.crearPlanEntregaVacio(tipoNorm),
        ...pedido.planEntrega,
        tipo: tipoNorm,
        fecha: pedido.planEntrega.fecha || '',
        costoEnvio: pedido.planEntrega.costoEnvio ?? '',
        estadoCobroEnvio: pedido.planEntrega.estadoCobroEnvio || 'por_cobrar',
      };
      if (pedido.planEntrega.soloModalidad) {
        this.rellenarPlantillaPorTipo(tipoNorm, cliente);
      }
      this.pedidosSeleccionadosLote = loteExplicito?.length
        ? loteExplicito.filter((p) => p._id !== pedido._id).map((p) => String(p._id))
        : [];
    } else {
      const m = this.perfilTienda?.modalidadesEntrega;
      let tipoInicial: PlanEntregaForm['tipo'] = 'local';
      if (m) {
        if (m.local?.activo) tipoInicial = 'local';
        else if (m.puntoComun?.activo) tipoInicial = 'punto_comun';
        else if (m.encomienda?.activo) tipoInicial = 'encomienda';
      }
      this.planEntrega = this.crearPlanEntregaVacio(tipoInicial);
      this.rellenarPlantillaPorTipo(tipoInicial, cliente);

      if (loteExplicito?.length) {
        this.pedidosSeleccionadosLote = loteExplicito
          .filter((p) => p._id !== pedido._id)
          .map((p) => String(p._id));
      } else {
        this.pedidosSeleccionadosLote =
          clienteIdStr && !this.esClienteSinRegistro(pedido.clienteId)
            ? this.pedidos
                .filter(
                  (p) =>
                    p._id !== pedido._id &&
                    p.estadoEntrega === 'pendiente' &&
                    !this.tieneEntregaCompleta(p) &&
                    String(this.obtenerId(p.clienteId) || '') === clienteIdStr,
                )
                .map((p) => String(p._id))
            : [];
      }
    }
  }

  abrirProgramarBolsa(bolsa: BolsaClienteGrupo) {
    const pendientes = bolsa.pendientesEntrega.length ? bolsa.pendientesEntrega : bolsa.pedidos;
    if (!pendientes.length) return;
    const base = pendientes.find((p) => this.tieneEntregaCompleta(p)) || pendientes[0];
    this.abrirEntrega(base, false, pendientes);
  }

  abrirConfirmarBolsa(bolsa: BolsaClienteGrupo) {
    if (!bolsa.listosParaConfirmar.length) return;
    this.abrirEntrega(bolsa.listosParaConfirmar[0], true, bolsa.listosParaConfirmar);
  }

  onTipoEntregaChange(tipo: PlanEntregaForm['tipo']) {
    const cliente = this.entregaPedido ? this.obtenerClienteObjeto(this.entregaPedido.clienteId) : null;
    this.planEntrega.tipo = tipo;
    this.rellenarPlantillaPorTipo(tipo, cliente);
  }

  private rellenarPlantillaPorTipo(tipo: PlanEntregaForm['tipo'], _cliente?: any) {
    const m = this.perfilTienda?.modalidadesEntrega;
    if (tipo === 'local' && m?.local) {
      if (m.local.direccion) this.planEntrega.lugar = m.local.direccion;
      if (m.local.googleMapsUrl) this.planEntrega.googleMapsUrl = m.local.googleMapsUrl;
      if (m.local.fotoUrl) this.planEntrega.fotoLocalUrl = m.local.fotoUrl;
      if (m.local.horario) this.planEntrega.horario = m.local.horario;
      if (m.local.referencia && !this.planEntrega.instrucciones) {
        this.planEntrega.instrucciones = m.local.referencia;
      }
      // En local propio la fecha es opcional para no estampar una fecha falsa sobre el horario fijo
    } else if (tipo === 'encomienda') {
      if (this.planEntrega.lugar === m?.local?.direccion) {
        this.planEntrega.lugar = '';
      }
      this.planEntrega.googleMapsUrl = '';
      this.planEntrega.fotoLocalUrl = '';
      if (m?.encomienda) {
        if (!this.planEntrega.empresaEnvio && m.encomienda.empresas) {
          this.planEntrega.empresaEnvio = m.encomienda.empresas.split(',')[0].trim();
        }
        if (
          (this.planEntrega.costoEnvio === '' || this.planEntrega.costoEnvio === undefined) &&
          m.encomienda.costoReferencia > 0
        ) {
          this.planEntrega.costoEnvio = m.encomienda.costoReferencia;
        }
      }
    } else if (tipo === 'punto_comun' || tipo === 'zona_comun') {
      this.planEntrega.fotoLocalUrl = '';
      if (this.planEntrega.lugar === m?.local?.direccion) {
        this.planEntrega.lugar = '';
        this.planEntrega.googleMapsUrl = '';
        this.planEntrega.horario = '';
      }
    }
  }

  irAConfigurarLocal() {
    this.entregaPedido = null;
    this.router.navigate(['/perfil-vendedor']);
  }

  tieneEntregaCompleta(pedido: any): boolean {
    const pl = pedido?.planEntrega;
    if (!pl || pl.soloModalidad) return false;
    if (pl.tipo === 'local') {
      return Boolean(pl.lugar && String(pl.lugar).trim());
    }
    return Boolean(pl.lugar && pl.fecha);
  }

  get conteoPuntoComunEnFechaActual(): number {
    const fecha = this.planEntrega?.fecha;
    if (!fecha || !this.entregaPedido) return 0;
    const excluidos = new Set([String(this.entregaPedido._id), ...this.pedidosSeleccionadosLote.map(String)]);
    return this.pedidos.filter((p) => {
      if (excluidos.has(String(p._id))) return false;
      if (p.estadoEntrega === 'entregado') return false;
      const pl = p.planEntrega;
      return pl && !pl.soloModalidad && (pl.tipo === 'punto_comun' || pl.tipo === 'zona_comun') && pl.fecha === fecha;
    }).length;
  }

  contarCompanerosJornada(pedido: any): number {
    const pl = pedido?.planEntrega;
    if (!pl || pl.soloModalidad || !(pl.tipo === 'punto_comun' || pl.tipo === 'zona_comun') || !pl.fecha) {
      return 1;
    }
    return this.pedidos.filter((p) => {
      if (pedido.estadoEntrega !== 'entregado' && p.estadoEntrega === 'entregado') return false;
      if (pedido.estadoEntrega === 'entregado' && p.estadoEntrega !== 'entregado') return false;
      const planItem = p.planEntrega;
      return (
        planItem &&
        !planItem.soloModalidad &&
        (planItem.tipo === 'punto_comun' || planItem.tipo === 'zona_comun') &&
        planItem.fecha === pl.fecha
      );
    }).length;
  }

  private hoyIso(): string {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  fechaHumanaCorta(fecha?: string): string {
    if (!fecha) return '';
    const partes = String(fecha).split('-');
    if (partes.length !== 3) return fecha;
    const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const idxMes = Number(partes[1]) - 1;
    const dia = Number(partes[2]);
    if (!Number.isFinite(dia) || idxMes < 0 || idxMes > 11) return `${partes[2]}/${partes[1]}`;
    return `${dia} ${meses[idxMes]}`;
  }

  resumenCabeceraEntrega(pedido: any): string {
    const pl = pedido?.planEntrega;
    if (!pl) return 'Sin programar';
    if (pl.soloModalidad) return `${this.etiquetaTipoEntrega(pl.tipo)} · Completar`;
    if (pl.tipo === 'local') {
      const mostrarCita = pl.fecha && pl.fecha >= this.hoyIso();
      return mostrarCita ? `Local propio · ${this.fechaHumanaCorta(pl.fecha)}` : 'Local propio';
    }
    if (pl.tipo === 'encomienda') {
      const emp = pl.empresaEnvio ? ` · ${pl.empresaEnvio}` : '';
      return `Encomienda${emp}`;
    }
    const fTxt = this.fechaHumanaCorta(pl.fecha);
    return fTxt ? `Punto común · ${fTxt}` : 'Punto en común';
  }

  sublineaTablaEntrega(pedido: any): string {
    const pl = pedido?.planEntrega;
    if (!pl || pl.soloModalidad || pedido?.estadoEntrega === 'entregado') return '';
    if (pl.tipo === 'local') {
      return '';
    }
    if (pl.tipo === 'encomienda') {
      if (pl.numeroGuia) return `Guía ${pl.numeroGuia}`;
      return pl.lugar || '';
    }
    return pl.lugar || '';
  }

  resumenDetalleEntrega(pedido: any): string {
    const pl = pedido?.planEntrega;
    if (!pl || pl.soloModalidad) return '';
    if (pl.tipo === 'encomienda') {
      const partes: string[] = [];
      if (pl.numeroGuia) partes.push(`Guía ${pl.numeroGuia}`);
      if (pl.lugar) partes.push(pl.lugar);
      if (pl.fecha) partes.push(this.fechaHumanaCorta(pl.fecha));
      if (pl.costoEnvio !== undefined && pl.costoEnvio !== '') {
        partes.push(
          `Envío L ${this.formatearMonto(pl.costoEnvio)} (${pl.estadoCobroEnvio === 'pagado' ? 'pagado' : 'por cobrar'})`,
        );
      }
      return partes.join(' · ');
    }
    const partes: string[] = [];
    if (pl.lugar) partes.push(pl.lugar);
    if (pl.horario) partes.push(pl.horario);
    return partes.join(' · ');
  }

  guardarSoloModalidadEntrega() {
    if (this.entregaGuardando || !this.entregaPedido) return;
    if (this.planEntrega.tipo === 'local') return;

    this.entregaGuardando = true;
    this.entregaError = '';
    const ids = [this.entregaPedido._id, ...this.pedidosSeleccionadosLote];
    const payload = { tipo: this.planEntrega.tipo, soloModalidad: true };

    if (ids.length > 1) {
      this.pedidoService.programarEntregaLote(ids, payload, false).subscribe({
        next: (actualizados: any[]) => {
          const mapa = new Map((actualizados || []).map((a) => [String(a._id), a]));
          this.pedidos = this.pedidos.map((item) => mapa.get(String(item._id)) || item);
          this.filtrarPedidos(false);
          this.mensaje = `Modalidad "${this.etiquetaTipoEntrega(this.planEntrega.tipo)}" guardada en ${ids.length} artículos`;
          this.entregaGuardando = false;
          this.entregaPedido = null;
          this.pedidosSeleccionadosLote = [];
          this.detectorCambios.detectChanges();
        },
        error: (error) => {
          this.entregaError = error.error?.mensaje || 'No se pudo guardar la modalidad.';
          this.entregaGuardando = false;
          this.detectorCambios.detectChanges();
        },
      });
      return;
    }

    const id = this.entregaPedido._id;
    this.pedidoService.programarEntrega(id, payload, false).subscribe({
      next: (actualizado: any) => {
        this.pedidos = this.pedidos.map((item) => (item._id === id ? actualizado : item));
        this.filtrarPedidos(false);
        this.mensaje = `Modalidad "${this.etiquetaTipoEntrega(this.planEntrega.tipo)}" guardada`;
        this.entregaGuardando = false;
        this.entregaPedido = null;
        this.pedidosSeleccionadosLote = [];
        this.detectorCambios.detectChanges();
      },
      error: (error) => {
        this.entregaError = error.error?.mensaje || 'No se pudo guardar la modalidad.';
        this.entregaGuardando = false;
        this.detectorCambios.detectChanges();
      },
    });
  }

  aplicarDatosLocalTienda() {
    const local = this.perfilTienda?.modalidadesEntrega?.local;
    if (!local) return;
    this.planEntrega.lugar = local.direccion || this.planEntrega.lugar;
    this.planEntrega.googleMapsUrl = local.googleMapsUrl || this.planEntrega.googleMapsUrl;
    this.planEntrega.fotoLocalUrl = local.fotoUrl || this.planEntrega.fotoLocalUrl;
    this.planEntrega.horario = local.horario || this.planEntrega.horario;
    if (!this.planEntrega.instrucciones && local.referencia) {
      this.planEntrega.instrucciones = local.referencia;
    }
  }

  aplicarPuntoSugerido(sug: PuntoEntregaSugerido) {
    this.planEntrega.lugar = sug.lugar;
    if (sug.googleMapsUrl !== undefined) this.planEntrega.googleMapsUrl = sug.googleMapsUrl;
    if (sug.fecha) this.planEntrega.fecha = sug.fecha;
    if (sug.horario !== undefined) this.planEntrega.horario = sug.horario;
    if (sug.instrucciones !== undefined) this.planEntrega.instrucciones = sug.instrucciones;
  }

  get puntosComunesSugeridos(): PuntoEntregaSugerido[] {
    const sugerencias: PuntoEntregaSugerido[] = [];
    const vistos = new Set<string>();

    for (const p of this.pedidos) {
      const pl = p?.planEntrega;
      if (pl && !pl.soloModalidad && (pl.tipo === 'punto_comun' || pl.tipo === 'zona_comun') && pl.lugar) {
        const clave = `${pl.lugar.toLowerCase()}::${pl.fecha || ''}`;
        if (!vistos.has(clave)) {
          vistos.add(clave);
          sugerencias.push({
            etiqueta: pl.fecha ? `${pl.lugar} (${this.fechaCorta(pl.fecha)})` : pl.lugar,
            lugar: pl.lugar,
            googleMapsUrl: pl.googleMapsUrl || '',
            fecha: pl.fecha || '',
            horario: pl.horario || '',
            instrucciones: pl.instrucciones || '',
          });
        }
      }
    }

    const zonasConfig = String(this.perfilTienda?.modalidadesEntrega?.puntoComun?.zonasFrecuentes || '')
      .split(',')
      .map((z) => z.trim())
      .filter(Boolean);

    for (const zona of zonasConfig) {
      const clave = `${zona.toLowerCase()}::`;
      if (!vistos.has(clave)) {
        vistos.add(clave);
        sugerencias.push({
          etiqueta: zona,
          lugar: zona,
        });
      }
    }

    return sugerencias.slice(0, 6);
  }

  get pedidosPendientesMismoCliente(): any[] {
    if (!this.entregaPedido || this.esClienteSinRegistro(this.entregaPedido.clienteId)) return [];
    const clienteIdStr = String(this.obtenerId(this.entregaPedido.clienteId) || '');
    return this.pedidos.filter(
      (p) =>
        p._id !== this.entregaPedido._id &&
        p.estadoEntrega === 'pendiente' &&
        String(this.obtenerId(p.clienteId) || '') === clienteIdStr,
    );
  }

  get otrosPedidosPendientesLote(): any[] {
    if (!this.entregaPedido) return [];
    const clienteIdStr = String(this.obtenerId(this.entregaPedido.clienteId) || '');
    return this.pedidos
      .filter(
        (p) =>
          p._id !== this.entregaPedido._id &&
          p.estadoEntrega === 'pendiente' &&
          String(this.obtenerId(p.clienteId) || '') !== clienteIdStr,
      )
      .map((p) => ({
        ...p,
        clienteNombre: this.obtenerNombreCliente(p.clienteId),
      }));
  }

  get montoPendienteConfirmacionActual(): number {
    return this.articulosConfirmandoLote
      .filter((p) => p.estadoPago === 'pendiente')
      .reduce((acc, p) => acc + this.calcularTotal(p), 0);
  }

  get tieneSaldoPendienteEnAvisoActual(): boolean {
    if (!this.entregaPedido) return false;
    const clienteIdStr = String(this.obtenerId(this.entregaPedido.clienteId) || '');
    const ids = new Set([String(this.entregaPedido._id), ...this.pedidosSeleccionadosLote.map(String)]);
    return this.pedidos.some(
      (p) =>
        ids.has(String(p._id)) &&
        String(this.obtenerId(p.clienteId) || '') === clienteIdStr &&
        p.estadoPago === 'pendiente',
    );
  }

  togglePedidoEnLote(id: string) {
    const idStr = String(id);
    if (this.pedidosSeleccionadosLote.includes(idStr)) {
      this.pedidosSeleccionadosLote = this.pedidosSeleccionadosLote.filter((item) => item !== idStr);
    } else {
      this.pedidosSeleccionadosLote = [...this.pedidosSeleccionadosLote, idStr];
    }
  }

  seleccionarTodosMismoCliente() {
    const idsCliente = this.pedidosPendientesMismoCliente.map((p) => String(p._id));
    const set = new Set([...this.pedidosSeleccionadosLote, ...idsCliente]);
    this.pedidosSeleccionadosLote = [...set];
  }

  cerrarEntrega() {
    if (!this.entregaGuardando) {
      this.entregaPedido = null;
      this.articulosConfirmandoLote = [];
      this.pedidosSeleccionadosLote = [];
    }
  }

  private construirPayloadPlan(): any {
    const p = this.planEntrega;
    const payload: any = {
      tipo: p.tipo === 'zona_comun' ? 'punto_comun' : p.tipo,
      lugar: (p.lugar || '').trim(),
    };
    if (p.fecha?.trim()) payload.fecha = p.fecha.trim();
    if (p.googleMapsUrl?.trim()) payload.googleMapsUrl = p.googleMapsUrl.trim();
    if (p.tipo === 'local' && p.fotoLocalUrl?.trim()) payload.fotoLocalUrl = p.fotoLocalUrl.trim();
    if (p.horario?.trim()) payload.horario = p.horario.trim();
    if (p.instrucciones?.trim()) payload.instrucciones = p.instrucciones.trim();
    if (p.tipo === 'encomienda') {
      if (p.empresaEnvio?.trim()) payload.empresaEnvio = p.empresaEnvio.trim();
      if (p.costoEnvio !== '' && p.costoEnvio !== null && p.costoEnvio !== undefined) {
        payload.costoEnvio = Number(p.costoEnvio);
      }
      if (p.estadoCobroEnvio) payload.estadoCobroEnvio = p.estadoCobroEnvio;
      if (p.numeroGuia?.trim()) payload.numeroGuia = p.numeroGuia.trim();
    }
    if (p.notificadoEn) payload.notificadoEn = p.notificadoEn;
    return payload;
  }

  confirmarEntregaModal(opciones: ConfirmarEntregaPayload) {
    if (this.entregaGuardando || !this.entregaPedido) return;
    const lote = this.articulosConfirmandoLote.length ? this.articulosConfirmandoLote : [this.entregaPedido];
    const idsEntrega = lote.map((p) => String(p._id));
    const pendientesCobro = opciones.cobrarPendientes
      ? lote.filter((p) => p.estadoPago === 'pendiente' && !p.reservaSolicitudId)
      : [];

    this.entregaGuardando = true;
    this.entregaError = '';

    const peticionCobro$ = pendientesCobro.length
      ? forkJoin(pendientesCobro.map((p) => this.pedidoService.marcarPago(p._id, 'pagado')))
      : of([]);

    peticionCobro$.subscribe({
      next: (pagados: any[]) => {
        if (pagados.length) {
          const mapaPagos = new Map(pagados.map((a: any) => [String(a._id), a]));
          this.pedidos = this.pedidos.map((item) => mapaPagos.get(String(item._id)) || item);
        }

        const obsEntrega$ =
          idsEntrega.length > 1
            ? this.pedidoService.programarEntregaLote(idsEntrega, undefined, false, { estadoEntrega: 'entregado' })
            : this.pedidoService.marcarEntrega(idsEntrega[0], 'entregado');

        obsEntrega$.subscribe({
          next: (resEntrega: any) => {
            const listaActualizados = Array.isArray(resEntrega) ? resEntrega : [resEntrega];
            const mapa = new Map(listaActualizados.map((a: any) => [String(a._id), a]));
            this.pedidos = this.pedidos.map((item) => mapa.get(String(item._id)) || item);
            this.filtrarPedidos(false);
            this.mensaje =
              idsEntrega.length > 1
                ? `Bolsa entregada (${idsEntrega.length} artículos)`
                : 'Entrega confirmada';
            this.entregaGuardando = false;
            this.entregaPedido = null;
            this.articulosConfirmandoLote = [];
            this.detectorCambios.detectChanges();
          },
          error: (error) => {
            this.entregaError = error.error?.mensaje || 'No se pudo confirmar la entrega. Intentá de nuevo.';
            this.entregaGuardando = false;
            this.detectorCambios.detectChanges();
          },
        });
      },
      error: (error) => {
        this.entregaError = error.error?.mensaje || 'No se pudo registrar el cobro previo a la entrega.';
        this.entregaGuardando = false;
        this.detectorCambios.detectChanges();
      },
    });
  }

  guardarEntrega(enviarMensajeWhatsApp = false) {
    if (this.entregaGuardando || !this.entregaPedido) return;

    if (this.entregaConfirmando) {
      this.confirmarEntregaModal({ enviarWhatsApp: false, cobrarPendientes: false });
      return;
    }

    if (this.planEntrega.tipo === 'local') {
      this.aplicarDatosLocalTienda();
      if (!this.planEntrega.lugar.trim()) {
        this.entregaError = 'Configura primero la dirección de tu local propio en Perfil público.';
        return;
      }
    } else {
      if (!this.planEntrega.lugar.trim() || !this.planEntrega.fecha) {
        this.entregaError = 'Completá el lugar y la fecha acordada para esta entrega.';
        return;
      }
      if (this.planEntrega.tipo === 'encomienda' && !String(this.planEntrega.empresaEnvio || '').trim()) {
        this.entregaError = 'Indicá la empresa o servicio de envío para la encomienda.';
        return;
      }
    }

    this.entregaGuardando = true;
    this.entregaError = '';
    const id = String(this.entregaPedido._id);
    const payloadPlan = this.construirPayloadPlan();
    const idsLote = [id, ...this.pedidosSeleccionadosLote.map(String)];
    const notificarPrincipal = enviarMensajeWhatsApp && this.puedeEnviarMensajeDirecto(this.entregaPedido);
    const clienteActualId = String(this.obtenerId(this.entregaPedido.clienteId) || '');

    if (idsLote.length > 1) {
      const idsDelClienteActual = notificarPrincipal
        ? this.pedidos
            .filter(
              (p) =>
                idsLote.includes(String(p._id)) &&
                String(this.obtenerId(p.clienteId) || '') === clienteActualId,
            )
            .map((p) => String(p._id))
        : [];

      this.pedidoService
        .programarEntregaLote(idsLote, payloadPlan, false, {
          notificarPedidoIds: idsDelClienteActual.length ? idsDelClienteActual : undefined,
        })
        .subscribe({
          next: (actualizados: any[]) => {
            const mapa = new Map((actualizados || []).map((a) => [String(a._id), a]));
            this.pedidos = this.pedidos.map((item) => mapa.get(String(item._id)) || item);
            this.filtrarPedidos(false);
            if (notificarPrincipal) {
              const principal = mapa.get(id) || { ...this.entregaPedido, planEntrega: payloadPlan };
              this.abrirWhatsAppDirecto(principal, payloadPlan, idsLote);
            }
            this.mensaje = `Entrega programada en ${idsLote.length} artículos`;
            this.entregaGuardando = false;
            this.entregaPedido = null;
            this.pedidosSeleccionadosLote = [];
            this.detectorCambios.detectChanges();
          },
          error: (error) => {
            this.entregaError = error.error?.mensaje || 'No se pudo programar el lote de entregas.';
            this.entregaGuardando = false;
            this.detectorCambios.detectChanges();
          },
        });
    } else {
      this.pedidoService.programarEntrega(id, payloadPlan, notificarPrincipal).subscribe({
        next: (actualizado: any) => {
          this.pedidos = this.pedidos.map((item) => (String(item._id) === id ? actualizado : item));
          this.filtrarPedidos(false);
          if (notificarPrincipal) {
            this.abrirWhatsAppDirecto(actualizado, actualizado.planEntrega || payloadPlan, [id]);
          }
          this.mensaje = notificarPrincipal ? 'Entrega programada y aviso abierto en WhatsApp' : 'Entrega programada';
          this.entregaGuardando = false;
          this.entregaPedido = null;
          this.detectorCambios.detectChanges();
        },
        error: (error) => {
          this.entregaError = error.error?.mensaje || 'No se pudo guardar la entrega. Intentá de nuevo.';
          this.entregaGuardando = false;
          this.detectorCambios.detectChanges();
        },
      });
    }
  }

  cobrarBolsaCompleta(bolsa: BolsaClienteGrupo) {
    if (this.cargando) return;
    const pendientes = bolsa.pedidos.filter((p) => p.estadoPago === 'pendiente' && !p.reservaSolicitudId);
    if (!pendientes.length) return;
    const idsCobrados = pendientes.map((p) => String(p._id));

    this.cargando = true;
    this.error = '';
    forkJoin(pendientes.map((p) => this.pedidoService.marcarPago(p._id, 'pagado'))).subscribe({
      next: (actualizados: any[]) => {
        const mapa = new Map((actualizados || []).map((a) => [String(a._id), a]));
        this.pedidos = this.pedidos.map((item) => mapa.get(String(item._id)) || item);
        this.filtrarPedidos(false);
        const texto =
          pendientes.length > 1
            ? `Cobro registrado (${pendientes.length} artículos de ${bolsa.clienteNombre})`
            : `Cobro registrado · ${bolsa.clienteNombre}`;
        this._mensaje = texto;
        this.toast.exito(texto, 6500, {
          etiqueta: 'Deshacer',
          callback: () => this.cambiarEstadoPagoLote(idsCobrados, 'pendiente'),
        });
        this.cargando = false;
        this.detectorCambios.detectChanges();
      },
      error: (error) => {
        this.error = error.error?.mensaje || 'No se pudo registrar el cobro de la bolsa.';
        this.cargando = false;
        this.detectorCambios.detectChanges();
      },
    });
  }

  puedeRevertirPagoBolsa(bolsa: BolsaClienteGrupo): boolean {
    return bolsa.pedidos.some((p) => p.estadoPago === 'pagado' && !p.reservaSolicitudId);
  }

  revertirCobroBolsa(bolsa: BolsaClienteGrupo) {
    if (this.cargando) return;
    const pagadosRevertibles = bolsa.pedidos.filter(
      (p) => p.estadoPago === 'pagado' && !p.reservaSolicitudId,
    );
    if (!pagadosRevertibles.length) return;
    const ids = pagadosRevertibles.map((p) => String(p._id));
    this.cambiarEstadoPagoLote(ids, 'pendiente', bolsa.clienteNombre);
  }

  private cambiarEstadoPagoLote(
    ids: string[],
    estadoPago: 'pagado' | 'pendiente',
    nombreCliente?: string,
  ) {
    if (this.cargando || !ids.length) return;
    this.cargando = true;
    this.error = '';
    forkJoin(ids.map((id) => this.pedidoService.marcarPago(id, estadoPago))).subscribe({
      next: (actualizados: any[]) => {
        const mapa = new Map((actualizados || []).map((a) => [String(a._id), a]));
        this.pedidos = this.pedidos.map((item) => mapa.get(String(item._id)) || item);
        this.filtrarPedidos(false);
        const reverso = estadoPago === 'pagado' ? 'pendiente' : 'pagado';
        const texto =
          estadoPago === 'pendiente'
            ? `Cobro revertido a pendiente${nombreCliente ? ' · ' + nombreCliente : ''}`
            : `Cobro restaurado${nombreCliente ? ' · ' + nombreCliente : ''}`;
        this._mensaje = texto;
        this.toast.exito(texto, 6000, {
          etiqueta: 'Deshacer',
          callback: () => this.cambiarEstadoPagoLote(ids, reverso, nombreCliente),
        });
        this.cargando = false;
        this.detectorCambios.detectChanges();
      },
      error: (error) => {
        this.error = error.error?.mensaje || 'No se pudo actualizar el estado del cobro.';
        this.cargando = false;
        this.detectorCambios.detectChanges();
      },
    });
  }

  avisarBolsaPorWhatsApp(bolsa: BolsaClienteGrupo) {
    const programados = bolsa.listosParaConfirmar;
    if (!programados.length || !bolsa.tieneTelefonoValido) return;
    const base = programados[0];
    const ids = programados.map((p) => String(p._id));

    this.abrirWhatsAppDirecto(base, base.planEntrega, ids);
    this.pedidoService
      .programarEntregaLote(ids, undefined, true)
      .subscribe({
        next: (actualizados: any[]) => {
          const mapa = new Map((actualizados || []).map((a) => [String(a._id), a]));
          this.pedidos = this.pedidos.map((item) => mapa.get(String(item._id)) || item);
          this.filtrarPedidos(false);
          this.mensaje = `Aviso abierto en WhatsApp para ${bolsa.clienteNombre}`;
          this.detectorCambios.detectChanges();
        },
        error: () => {
          // El mensaje ya se abrió en WhatsApp
        },
      });
  }

  guardarTelefonoRapidoCliente(telefono: string) {
    const telLimpio = String(telefono || '').trim();
    if (!telLimpio || !this.entregaPedido || this.guardandoTelefonoCliente) return;
    const cliente = this.obtenerClienteObjeto(this.entregaPedido.clienteId);
    if (!cliente?._id) return;

    this.guardandoTelefonoCliente = true;
    this.entregaError = '';
    this.clienteService.actualizarCliente(cliente._id, { telefono: telLimpio }).subscribe({
      next: (clienteActualizado: any) => {
        this.clientes = this.clientes.map((c) => (String(c._id) === String(cliente._id) ? clienteActualizado : c));
        this.guardandoTelefonoCliente = false;
        this.telefonoRapidoCliente = '';
        this.mensaje = 'Teléfono del cliente guardado';
        this.detectorCambios.detectChanges();
      },
      error: (error) => {
        this.entregaError = error.error?.mensaje || 'No se pudo guardar el teléfono del cliente.';
        this.guardandoTelefonoCliente = false;
        this.detectorCambios.detectChanges();
      },
    });
  }

  obtenerClienteObjeto(clienteId: any): any {
    if (clienteId && typeof clienteId === 'object' && clienteId._id) {
      const enLista = this.clientes.find((c) => String(c._id) === String(clienteId._id));
      return enLista || clienteId;
    }
    const id = String(this.obtenerId(clienteId) || '').trim();
    if (!id) return null;
    return this.clientes.find((c) => String(c._id) === id) || null;
  }

  puedeEnviarMensajeDirecto(pedido: any): boolean {
    if (!pedido) return false;
    if (this.esClienteSinRegistro(pedido.clienteId)) return false;
    const cliente = this.obtenerClienteObjeto(pedido.clienteId);
    const digitos = String(cliente?.telefono || '').replace(/[^\d]/g, '');
    return digitos.length >= 8;
  }

  get mensajeWhatsAppPreview(): string {
    if (!this.entregaPedido) return '';
    return this.construirMensajeEntrega(this.entregaPedido, this.planEntrega, [
      this.entregaPedido._id,
      ...this.pedidosSeleccionadosLote,
    ]);
  }

  construirMensajeEntrega(pedidoBase: any, plan: any, idsIncluidos?: string[]): string {
    if (!pedidoBase || !plan) return '';
    const cliente = this.obtenerClienteObjeto(pedidoBase.clienteId);
    const nombreCliente = cliente?.nombre || this.obtenerNombreCliente(pedidoBase.clienteId);
    const tienda = this.perfilTienda?.nombrePublico?.trim() || 'nuestra tienda';
    const clienteIdStr = String(this.obtenerId(pedidoBase.clienteId) || '');

    let articulosCliente = [pedidoBase];
    if (Array.isArray(idsIncluidos) && idsIncluidos.length > 1) {
      const setIds = new Set(idsIncluidos.map(String));
      const encontrados = this.pedidos.filter(
        (p) => setIds.has(String(p._id)) && String(this.obtenerId(p.clienteId) || '') === clienteIdStr,
      );
      if (encontrados.length > 0) articulosCliente = encontrados;
    } else if (plan.lugar) {
      const coincidentes = this.pedidos.filter(
        (p) =>
          String(this.obtenerId(p.clienteId) || '') === clienteIdStr &&
          p.estadoEntrega === 'pendiente' &&
          (p._id === pedidoBase._id ||
            (p.planEntrega &&
              !p.planEntrega.soloModalidad &&
              p.planEntrega.tipo === plan.tipo &&
              p.planEntrega.lugar === plan.lugar &&
              (p.planEntrega.fecha || '') === (plan.fecha || ''))),
      );
      if (coincidentes.length > 0) articulosCliente = coincidentes;
    }

    const listaArticulos = articulosCliente
      .map((a) => `${a.producto}${Number(a.cantidad) > 1 ? ' (×' + a.cantidad + ')' : ''}`)
      .join(', ');

    const saldoPendiente = articulosCliente
      .filter((a) => a.estadoPago === 'pendiente')
      .reduce((acc, a) => acc + this.calcularTotal(a), 0);

    const lineas: string[] = [`Hola ${nombreCliente}, te saludamos de ${tienda}.`];

    if (plan.tipo === 'local') {
      if (plan.fecha) {
        lineas.push(
          `Tu pedido (${listaArticulos}) estará listo para retiro en nuestro local el día ${this.fechaEntrega(plan.fecha)}${plan.horario ? ' (' + plan.horario + ')' : ''}.`,
        );
      } else {
        lineas.push(
          `Tu pedido (${listaArticulos}) ya está listo para recoger en nuestro local${plan.horario ? ' en horario ' + plan.horario : ''}.`,
        );
      }
      lineas.push(`Dirección: ${plan.lugar || 'dirección del local'}.`);
    } else if (plan.tipo === 'encomienda') {
      const fechaTxt = plan.fecha ? ` para el ${this.fechaEntrega(plan.fecha)}` : '';
      lineas.push(
        `Programamos el envío de tu pedido (${listaArticulos}) por ${plan.empresaEnvio || 'encomienda'}${fechaTxt} hacia: ${plan.lugar || 'tu dirección'}.`,
      );
      if (plan.numeroGuia) {
        lineas.push(`Número de guía / rastreo: ${plan.numeroGuia}.`);
      }
      if (plan.costoEnvio !== undefined && plan.costoEnvio !== '' && Number(plan.costoEnvio) >= 0) {
        const cobroTxt =
          plan.estadoCobroEnvio === 'pagado' ? 'envío ya cubierto' : 'costo de envío al recibir';
        lineas.push(`Envío: L ${this.formatearMonto(plan.costoEnvio)} (${cobroTxt}).`);
      }
    } else {
      const fechaTxt = plan.fecha ? this.fechaEntrega(plan.fecha) : 'fecha acordada';
      lineas.push(
        `Programamos la entrega de tu pedido (${listaArticulos}) en punto en común el día ${fechaTxt}${plan.horario ? ' (' + plan.horario + ')' : ''}.`,
      );
      lineas.push(`Punto de encuentro: ${plan.lugar || 'punto acordado'}.`);
    }

    if (saldoPendiente > 0) {
      lineas.push(`Monto pendiente del pedido a cancelar en la entrega: L ${this.formatearMonto(saldoPendiente)}.`);
    } else {
      lineas.push(`Estado del pedido: Pagado ✓.`);
    }

    if (plan.instrucciones) {
      lineas.push(`Indicaciones: ${plan.instrucciones}.`);
    }
    if (plan.googleMapsUrl) {
      lineas.push(`Ubicación en Google Maps: ${this.obtenerEnlaceMaps(plan.googleMapsUrl)}`);
    }

    return lineas.join('\n');
  }

  enviarMensajeDirectoDesdeListado(pedido: any) {
    if (!this.tieneEntregaCompleta(pedido) || !this.puedeEnviarMensajeDirecto(pedido)) return;
    this.abrirWhatsAppDirecto(pedido, pedido.planEntrega);
    this.pedidoService.marcarNotificadoEntrega(pedido._id).subscribe({
      next: (actualizado: any) => {
        this.pedidos = this.pedidos.map((item) => (item._id === pedido._id ? actualizado : item));
        this.filtrarPedidos(false);
        this.mensaje = 'Aviso de entrega abierto en WhatsApp';
        this.detectorCambios.detectChanges();
      },
      error: () => {
        // El enlace ya se abrió al vendedor
      },
    });
  }

  private abrirWhatsAppDirecto(pedido: any, plan: any, idsIncluidos?: string[]) {
    const cliente = this.obtenerClienteObjeto(pedido.clienteId);
    let digitos = String(cliente?.telefono || '').replace(/[^\d]/g, '');
    if (digitos.length === 8) {
      digitos = `504${digitos}`;
    }
    if (digitos.length < 8) return;
    const texto = this.construirMensajeEntrega(pedido, plan, idsIncluidos);
    const url = `https://wa.me/${digitos}?text=${encodeURIComponent(texto)}`;
    if (typeof window !== 'undefined' && typeof window.open === 'function') {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  }

  etiquetaTipoEntrega(tipo?: string): string {
    if (tipo === 'local') return 'Local propio';
    if (tipo === 'encomienda') return 'Encomienda';
    return 'Punto en común';
  }

  obtenerEnlaceMaps(valor?: string): string {
    const limpio = String(valor || '').trim();
    if (!limpio) return '';
    if (limpio.startsWith('http://') || limpio.startsWith('https://')) return limpio;
    if (limpio.includes('maps.google') || limpio.includes('goo.gl/maps') || limpio.includes('maps.app.goo.gl')) {
      return `https://${limpio}`;
    }
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(limpio)}`;
  }

  fechaEntrega(fecha?: string): string {
    if (!fecha) return '';
    const [ano, mes, dia] = fecha.split('-');
    return dia && mes && ano ? `${dia}/${mes}/${ano}` : fecha;
  }

  fechaCorta(fecha?: string): string {
    if (!fecha) return '';
    const partes = String(fecha).split('-');
    return partes.length === 3 ? `${partes[2]}/${partes[1]}` : fecha;
  }

  private obtenerInicialesTexto(nombre: string): string {
    const partes = String(nombre || '')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (!partes.length) return 'CL';
    if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
    return (partes[0][0] + partes[1][0]).toUpperCase();
  }

  private construirBolsaDesdeLista(clave: string, items: any[]): BolsaClienteGrupo {
    const primero = items[0];
    const clienteObj = this.obtenerClienteObjeto(primero.clienteId);
    const clienteNombre = this.obtenerNombreCliente(primero.clienteId);
    const telefono = String(clienteObj?.telefono || '').trim();
    const digitos = telefono.replace(/[^\d]/g, '');

    const pendientesEntrega = items.filter((p) => p.estadoEntrega === 'pendiente');
    const listosParaConfirmar = pendientesEntrega.filter((p) => this.tieneEntregaCompleta(p));
    const sinProgramarCount = pendientesEntrega.filter((p) => !this.tieneEntregaCompleta(p)).length;

    const totalImporte = items.reduce((acc, p) => acc + this.calcularTotal(p), 0);
    const montoPendientePago = items
      .filter((p) => p.estadoPago === 'pendiente')
      .reduce((acc, p) => acc + this.calcularTotal(p), 0);

    let resumenModalidad = 'Sin programar';
    let resumenDetalle = '';
    let tonoEntrega: BadgeTone = 'neutral';
    let googleMapsUrl = '';

    if (pendientesEntrega.length === 0) {
      resumenModalidad = 'Entregado';
      tonoEntrega = 'success';
      const conPlan = items.find((p) => p.planEntrega);
      if (conPlan) resumenDetalle = this.resumenDetalleEntrega(conPlan);
    } else if (listosParaConfirmar.length > 0) {
      const ref = listosParaConfirmar[0];
      resumenModalidad = this.resumenCabeceraEntrega(ref);
      resumenDetalle = this.resumenDetalleEntrega(ref);
      googleMapsUrl = ref.planEntrega?.googleMapsUrl || '';
      tonoEntrega = sinProgramarCount > 0 ? 'warning' : 'brand';
      if (sinProgramarCount > 0) {
        resumenModalidad += ` (+${sinProgramarCount} sin programar)`;
      }
    } else {
      const soloMod = pendientesEntrega.find((p) => p.planEntrega?.soloModalidad);
      if (soloMod) {
        resumenModalidad = `${this.etiquetaTipoEntrega(soloMod.planEntrega.tipo)} · Por coordinar`;
        tonoEntrega = 'warning';
      }
    }

    const todosAvisados =
      listosParaConfirmar.length > 0 && listosParaConfirmar.every((p) => Boolean(p.planEntrega?.notificadoEn));
    const algunoAvisado = listosParaConfirmar.some((p) => Boolean(p.planEntrega?.notificadoEn));

    return {
      clave,
      clienteId: String(this.obtenerId(primero.clienteId) || ''),
      clienteNombre,
      iniciales: this.obtenerInicialesTexto(clienteNombre),
      telefono,
      tieneTelefonoValido: !this.esClienteSinRegistro(primero.clienteId) && digitos.length >= 8,
      pedidos: items,
      pendientesEntrega,
      listosParaConfirmar,
      sinProgramarCount,
      totalImporte,
      montoPendientePago,
      resumenModalidad,
      resumenDetalle,
      tonoEntrega,
      googleMapsUrl,
      todosAvisados,
      algunoAvisado,
    };
  }

  get bolsasEntrega(): BolsaClienteGrupo[] {
    const mapa = new Map<string, any[]>();
    for (const item of this.pedidosFiltrados) {
      const clienteIdStr = String(this.obtenerId(item.clienteId) || '');
      const clave =
        clienteIdStr && !this.esClienteSinRegistro(item.clienteId)
          ? `cli:${clienteIdStr}`
          : `ped:${item._id}`;
      const lista = mapa.get(clave) || [];
      lista.push(item);
      mapa.set(clave, lista);
    }

    return Array.from(mapa.entries()).map(([clave, items]) => this.construirBolsaDesdeLista(clave, items));
  }

  get jornadasEntrega(): JornadaEntregaGrupo[] {
    const mapaJornadas = new Map<
      string,
      {
        titulo: string;
        subtitulo: string;
        tipo: JornadaEntregaGrupo['tipo'];
        tono: BadgeTone;
        fecha?: string;
        googleMapsUrl?: string;
        orden: number;
        items: any[];
      }
    >();

    for (const item of this.pedidosFiltrados) {
      const pl = item.planEntrega;
      let clave = 'pendiente::sin_programar';
      let titulo = 'Pendientes de programar';
      let subtitulo = 'Artículos que aún no tienen lugar o modalidad definida';
      let tipo: JornadaEntregaGrupo['tipo'] = 'pendiente';
      let tono: BadgeTone = 'warning';
      let fecha: string | undefined;
      let googleMapsUrl: string | undefined;
      let orden = 40;

      if (pl && !pl.soloModalidad && this.tieneEntregaCompleta(item)) {
        if (pl.tipo === 'punto_comun' || pl.tipo === 'zona_comun') {
          const lugarNorm = String(pl.lugar || '').trim().toLowerCase();
          clave = `punto::${pl.fecha || ''}::${lugarNorm}`;
          titulo = `Punto en común · ${this.fechaEntrega(pl.fecha)}`;
          subtitulo = `${pl.lugar}${pl.horario ? ' · ' + pl.horario : ''}`;
          tipo = 'punto_comun';
          tono = 'brand';
          fecha = pl.fecha;
          googleMapsUrl = pl.googleMapsUrl;
          orden = 10;
        } else if (pl.tipo === 'local') {
          clave = pl.fecha ? `local::${pl.fecha}` : 'local::general';
          titulo = pl.fecha ? `Retiro en local · ${this.fechaEntrega(pl.fecha)}` : 'Retiro en local propio';
          subtitulo = `${pl.lugar}${pl.horario ? ' · ' + pl.horario : ''}`;
          tipo = 'local';
          tono = 'brand';
          fecha = pl.fecha;
          googleMapsUrl = pl.googleMapsUrl;
          orden = 20;
        } else if (pl.tipo === 'encomienda') {
          const empNorm = String(pl.empresaEnvio || 'Encomienda').trim();
          clave = `encomienda::${pl.fecha || ''}::${empNorm.toLowerCase()}`;
          titulo = `Encomienda · ${empNorm}${pl.fecha ? ' · ' + this.fechaCorta(pl.fecha) : ''}`;
          subtitulo = 'Envíos individuales programados';
          tipo = 'encomienda';
          tono = 'neutral';
          fecha = pl.fecha;
          orden = 30;
        }
      } else if (pl?.soloModalidad) {
        clave = `por_coordinar::${pl.tipo}`;
        titulo = `${this.etiquetaTipoEntrega(pl.tipo)} · Por coordinar detalles`;
        subtitulo = 'Modalidad preseleccionada; falta completar fecha o dirección';
        tipo = 'pendiente';
        tono = 'warning';
        orden = 35;
      }

      const actual = mapaJornadas.get(clave);
      if (actual) {
        actual.items.push(item);
        if (!actual.googleMapsUrl && googleMapsUrl) actual.googleMapsUrl = googleMapsUrl;
      } else {
        mapaJornadas.set(clave, {
          titulo,
          subtitulo,
          tipo,
          tono,
          fecha,
          googleMapsUrl,
          orden,
          items: [item],
        });
      }
    }

    return Array.from(mapaJornadas.entries())
      .sort((a, b) => {
        if (a[1].orden !== b[1].orden) return a[1].orden - b[1].orden;
        return String(a[1].fecha || '9999').localeCompare(String(b[1].fecha || '9999'));
      })
      .map(([clave, grupo]) => {
        const subMapaClientes = new Map<string, any[]>();
        for (const it of grupo.items) {
          const cid = String(this.obtenerId(it.clienteId) || '');
          const subClave =
            cid && !this.esClienteSinRegistro(it.clienteId)
              ? `${clave}::cli:${cid}`
              : `${clave}::ped:${it._id}`;
          const arr = subMapaClientes.get(subClave) || [];
          arr.push(it);
          subMapaClientes.set(subClave, arr);
        }
        const bolsas = Array.from(subMapaClientes.entries()).map(([k, arr]) =>
          this.construirBolsaDesdeLista(k, arr),
        );
        return {
          clave,
          titulo: grupo.titulo,
          subtitulo: grupo.subtitulo,
          tipo: grupo.tipo,
          tono: grupo.tono,
          fecha: grupo.fecha,
          googleMapsUrl: grupo.googleMapsUrl,
          totalArticulos: grupo.items.length,
          totalBolsas: bolsas.length,
          bolsas,
        };
      });
  }

  cambiarModoVista(nuevoModo: ModoVistaPedidos) {
    this.modoVista = nuevoModo;
  }

  onVistaTabKeydown(event: KeyboardEvent, index: number) {
    const modos: ModoVistaPedidos[] = ['articulos', 'bolsas', 'jornadas'];
    let nextIdx = -1;
    if (event.key === 'ArrowRight') nextIdx = (index + 1) % modos.length;
    else if (event.key === 'ArrowLeft') nextIdx = (index - 1 + modos.length) % modos.length;
    if (nextIdx !== -1) {
      event.preventDefault();
      this.modoVista = modos[nextIdx];
      const el = typeof document !== 'undefined' ? document.getElementById(`vista-tab-${modos[nextIdx]}`) : null;
      el?.focus();
    }
  }

  solicitudesAbiertas = false;
  pedidos: any[] = [];
  pedidosFiltrados: any[] = [];
  clientes: any[] = [];
  lives: any[] = [];
  productos: any[] = [];
  liveActivo: any = null;

  filtroLiveId = '';
  filtroClienteId = '';
  filtroProducto = '';
  filtroOperativo: FiltroOperativoPedidos = '';

  paginaActual = 1;
  elementosPorPagina = 10;

  busquedaPieza = '';
  piezaSeleccionada: any = null;

  pedido = {
    productoId: '',
    clienteId: '',
    liveId: '',
    producto: '',
    cantidad: 1,
    precio: 0,
    estadoPago: 'pendiente',
    estadoEntrega: 'pendiente',
    observaciones: '',
  };

  editando = false;
  pedidoEditandoId = '';
  confirmandoEliminarId = '';
  formularioExpandido = false;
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

  constructor(
    private authService: AuthService,
    private clienteService: ClienteService,
    private liveService: LiveService,
    private productoService: ProductoService,
    private pedidoService: PedidoService,
    private router: Router,
    private detectorCambios: ChangeDetectorRef,
    @Optional() private route?: ActivatedRoute,
    @Optional() private perfilVendedorService?: PerfilVendedorService,
  ) {}

  get pedidosPaginados(): any[] {
    const res = paginarLista(this.pedidosFiltrados, this.paginaActual, this.elementosPorPagina);
    if (res.paginaSegura !== this.paginaActual) {
      this.paginaActual = res.paginaSegura;
    }
    return res.itemsPagina;
  }

  ngOnInit() {
    const filtroParam = this.route?.snapshot?.queryParamMap?.get('filtro');
    if (filtroParam === 'por-cobrar' || filtroParam === 'por-entregar') {
      this.filtroOperativo = filtroParam;
      if (filtroParam === 'por-entregar') {
        this.modoVista = 'bolsas';
      }
    }
    const abrirNuevo = this.route?.snapshot?.queryParamMap?.get('nuevo');
    if (abrirNuevo === '1') {
      this.formularioExpandido = true;
    }
    this.cargarDatosIniciales();
  }

  cargarDatosIniciales() {
    this.cargarPerfilTienda();
    this.cargarLiveActivo();
    this.listarClientes();
    this.listarLives();
    this.listarProductos();
    this.listarPedidos();
  }

  cargarPerfilTienda() {
    if (!this.perfilVendedorService) return;
    this.perfilVendedorService.obtenerMiPerfil().subscribe({
      next: (perfil: any) => {
        this.perfilTienda = perfil;
        this.detectorCambios.detectChanges();
      },
      error: () => {
        // Si no se puede cargar la plantilla de tienda, el formulario sigue operativo
      },
    });
  }

  cargarLiveActivo() {
    this.liveService.obtenerLiveActivo().subscribe({
      next: (respuesta: any) => {
        this.liveActivo = respuesta;

        if (this.liveActivo && !this.editando && !this.pedido.liveId) {
          this.pedido.liveId = this.liveActivo._id;
        }

        this.detectorCambios.detectChanges();
      },
      error: (error) => {
        console.error('Error al cargar Live activo', error);
        this.liveActivo = null;
        this.detectorCambios.detectChanges();
      },
    });
  }

  listarPedidos() {
    this.cargando = true;
    this.error = '';

    this.pedidoService.listarPedidos().subscribe({
      next: (respuesta: any) => {
        this.pedidos = Array.isArray(respuesta) ? respuesta : [];
        this.filtrarPedidos(false);
        this.cargando = false;
        this.detectorCambios.detectChanges();
      },
      error: (error) => {
        console.error('Error al listar pedidos', error);
        this.error = error.error?.mensaje || error.error?.error || 'Error al listar pedidos';
        this.cargando = false;
        this.detectorCambios.detectChanges();
      },
    });
  }

  listarClientes() {
    this.clienteService.listarClientes().subscribe({
      next: (respuesta: any) => {
        this.clientes = Array.isArray(respuesta) ? respuesta : [];
        this.filtrarPedidos(false);
        this.detectorCambios.detectChanges();
      },
      error: (error) => {
        console.error('Error al listar clientes', error);
        this.detectorCambios.detectChanges();
      },
    });
  }

  listarLives() {
    this.liveService.listarLives().subscribe({
      next: (respuesta: any) => {
        this.lives = Array.isArray(respuesta) ? respuesta : [];
        this.filtrarPedidos(false);
        this.detectorCambios.detectChanges();
      },
      error: (error) => {
        console.error('Error al listar Lives', error);
        this.detectorCambios.detectChanges();
      },
    });
  }

  listarProductos() {
    this.productoService.listarProductos().subscribe({
      next: (respuesta: any) => {
        this.productos = Array.isArray(respuesta) ? respuesta : [];
        if (this.editando && this.pedido.productoId) {
          this.piezaSeleccionada =
            this.productos.find(
              (p) => String(this.obtenerId(p._id)) === String(this.pedido.productoId),
            ) || null;
        }
        this.detectorCambios.detectChanges();
      },
      error: (error) => {
        console.error('Error al listar productos', error);
        this.detectorCambios.detectChanges();
      },
    });
  }

  cerrarPopover(popoverId: string) {
    const el = typeof document !== 'undefined' ? document.getElementById(popoverId) : null;
    if (el && typeof (el as any).hidePopover === 'function') {
      try {
        (el as any).hidePopover();
      } catch {
        // Ignorar si ya estaba cerrado
      }
    }
  }

  get piezasDisponibles(): any[] {
    const texto = this.normalizar(this.busquedaPieza);
    return this.productos.filter((p) => {
      if (p.estado !== 'activo') {
        return false;
      }
      if (!texto) {
        return true;
      }
      const cod = this.normalizar(String(p.codigo || ''));
      const nom = this.normalizar(String(p.nombre || ''));
      return cod.includes(texto) || nom.includes(texto);
    });
  }

  get livesDisponibles(): any[] {
    return this.lives.filter((l) => {
      if (this.editando && String(this.obtenerId(l._id)) === String(this.pedido.liveId)) {
        return true;
      }
      return l.estado === 'activo';
    });
  }

  seleccionarProducto(producto: any) {
    if (!producto) {
      this.deseleccionarProducto();
      return;
    }

    this.piezaSeleccionada = producto;
    this.pedido.productoId = producto._id;
    this.pedido.producto = producto.nombre;
    this.pedido.precio = Number(producto.precio) || 0;
    this.pedido.cantidad = 1;
    this.busquedaPieza = '';
    this.detectorCambios.detectChanges();
  }

  deseleccionarProducto() {
    this.piezaSeleccionada = null;
    this.pedido.productoId = '';
    this.pedido.producto = '';
    this.pedido.cantidad = 1;
    this.pedido.precio = 0;
    this.busquedaPieza = '';
    this.detectorCambios.detectChanges();
  }

  onSelectorPiezaChange(event: Event) {
    const select = event.target as HTMLSelectElement;
    const productoId = select?.value;
    if (!productoId) {
      this.deseleccionarProducto();
      return;
    }
    const producto = this.productos.find((p) => String(p._id) === String(productoId));
    if (producto) {
      this.seleccionarProducto(producto);
    }
  }

  guardarPedido() {
    if (this.cargando) {
      return;
    }

    this.mensaje = '';
    this.error = '';

    if (!this.pedido.clienteId) {
      this.error = 'El cliente es obligatorio';
      return;
    }

    if (!this.pedido.producto && !this.pedido.productoId) {
      this.error = 'Debes seleccionar o ingresar un producto';
      return;
    }

    if (
      this.pedido.precio === null ||
      this.pedido.precio === undefined ||
      Number(this.pedido.precio) < 0
    ) {
      this.error = 'El precio debe ser mayor o igual a 0';
      return;
    }

    if (this.pedido.productoId) {
      this.pedido.cantidad = 1;
      if (this.piezaSeleccionada && !this.editando) {
        this.pedido.producto = this.piezaSeleccionada.nombre;
      }
    } else if (Number(this.pedido.cantidad) < 1) {
      this.error = 'La cantidad debe ser mayor o igual a 1';
      return;
    }

    this.cargando = true;

    if (this.editando) {
      const payload: any = {
        clienteId: this.pedido.clienteId,
        liveId: this.pedido.liveId || null,
        precio: Number(this.pedido.precio),
        estadoPago: this.pedido.estadoPago,
        estadoEntrega: this.pedido.estadoEntrega,
        observaciones: this.pedido.observaciones || '',
      };

      if (this.pedido.productoId) {
        payload.productoId = this.pedido.productoId;
        payload.producto = this.pedido.producto;
        payload.cantidad = 1;
      } else {
        payload.producto = this.pedido.producto;
        payload.cantidad = Number(this.pedido.cantidad || 1);
      }

      this.pedidoService.actualizarPedido(this.pedidoEditandoId, payload).subscribe({
        next: (pedidoActualizado: any) => {
          const index = this.pedidos.findIndex(
            (pedidoItem) => pedidoItem._id === this.pedidoEditandoId,
          );

          if (index !== -1) {
            this.pedidos[index] = pedidoActualizado;
            this.pedidos = [...this.pedidos];
            this.filtrarPedidos(false);
          }

          this.cerrarFormulario();
          this.mensaje = 'Pedido actualizado correctamente';
          this.cargando = false;
          this.detectorCambios.detectChanges();
        },
        error: (error) => {
          console.error('Error al actualizar pedido', error);
          this.error =
            error.error?.mensaje || error.error?.error || 'Error al actualizar pedido';
          this.cargando = false;
          this.detectorCambios.detectChanges();
        },
      });
    } else {
      const payload: any = {
        clienteId: this.pedido.clienteId,
        producto: this.pedido.producto,
        cantidad: this.pedido.productoId ? 1 : Number(this.pedido.cantidad || 1),
        precio: Number(this.pedido.precio),
        estadoPago: this.pedido.estadoPago,
        estadoEntrega: this.pedido.estadoEntrega,
        observaciones: this.pedido.observaciones || '',
      };

      if (this.pedido.productoId) {
        payload.productoId = this.pedido.productoId;
      }

      if (this.pedido.liveId) {
        payload.liveId = this.pedido.liveId;
      }

      this.pedidoService.crearPedido(payload).subscribe({
        next: (pedidoCreado: any) => {
          this.pedidos = [pedidoCreado, ...this.pedidos];
          this.filtrarPedidos(true);
          this.cerrarFormulario();
          this.mensaje = 'Pedido registrado correctamente';
          this.cargando = false;
          this.listarProductos();
          this.detectorCambios.detectChanges();
        },
        error: (error) => {
          console.error('Error al crear pedido', error);
          this.error =
            error.error?.mensaje || error.error?.error || 'Error al crear pedido';
          this.cargando = false;
          this.detectorCambios.detectChanges();
        },
      });
    }
  }

  get totalImporteFiltrado(): number {
    return this.pedidosFiltrados.reduce((acc, p) => acc + this.calcularTotal(p), 0);
  }

  get totalPedidosActivos(): number {
    return this.pedidos.filter((p) => p.estadoEntrega !== 'entregado').length;
  }

  get totalSinProgramar(): number {
    return this.pedidos.filter(
      (p) => p.estadoEntrega === 'pendiente' && !this.tieneEntregaCompleta(p),
    ).length;
  }

  get totalPendientesPago(): number {
    return this.pedidos.filter((p) => p.estadoPago === 'pendiente' && p.estadoEntrega !== 'entregado').length;
  }

  get totalPendientesEntrega(): number {
    return this.pedidos.filter((p) => p.estadoEntrega === 'pendiente').length;
  }

  get totalEntregados(): number {
    return this.pedidos.filter((p) => p.estadoEntrega === 'entregado').length;
  }

  get tieneFiltrosActivos(): boolean {
    return Boolean(
      this.filtroLiveId ||
        this.filtroClienteId ||
        this.filtroModalidadEntrega ||
        this.filtroProducto.trim() ||
        this.filtroOperativo,
    );
  }

  seleccionarKpiOperativo(filtro: FiltroOperativoPedidos) {
    const desactivando = this.filtroOperativo === filtro;
    this.filtroOperativo = desactivando ? '' : filtro;
    if (!desactivando && filtro === 'por-entregar' && this.modoVista === 'articulos') {
      this.modoVista = 'bolsas';
    } else if (!desactivando && filtro === 'entregados') {
      this.modoVista = 'articulos';
    }
    this.filtrarPedidos(true);
  }

  alternarFormulario() {
    if (this.formularioExpandido) {
      this.cerrarFormulario();
    } else {
      this.editando = false;
      this.pedidoEditandoId = '';
      this.limpiarFormulario();
      this.formularioExpandido = true;
      this.mensaje = '';
      this.error = '';
    }
  }

  cerrarFormulario() {
    this.formularioExpandido = false;
    this.editando = false;
    this.pedidoEditandoId = '';
    this.limpiarFormulario();
  }

  solicitarEliminarPedido(id: string, popoverId?: string) {
    if (popoverId) this.cerrarPopover(popoverId);
    this.confirmandoEliminarId = id;
  }

  cancelarEliminarPedido() {
    this.confirmandoEliminarId = '';
  }

  editarPedido(pedido: any, popoverId?: string) {
    if (popoverId) this.cerrarPopover(popoverId);
    if (this.cargando || pedido.reservaSolicitudId) return;
    this.editando = true;
    this.formularioExpandido = true;
    this.confirmandoEliminarId = '';
    this.pedidoEditandoId = pedido._id;
    const prodId = this.obtenerId(pedido.productoId) || '';

    this.piezaSeleccionada = prodId
      ? this.productos.find((p) => String(this.obtenerId(p._id)) === String(prodId)) || null
      : null;

    this.pedido = {
      productoId: prodId,
      clienteId: this.obtenerId(pedido.clienteId),
      liveId: this.obtenerId(pedido.liveId) || '',
      producto: pedido.producto || '',
      cantidad: pedido.cantidad || 1,
      precio: pedido.precio !== undefined ? pedido.precio : 0,
      estadoPago: pedido.estadoPago || 'pendiente',
      estadoEntrega: pedido.estadoEntrega || 'pendiente',
      observaciones: pedido.observaciones || '',
    };
    this.mensaje = '';
    this.error = '';
    this.detectorCambios.detectChanges();
  }

  cancelarEdicion() {
    this.cerrarFormulario();
    this.mensaje = '';
    this.error = '';
    this.detectorCambios.detectChanges();
  }

  eliminarPedido(id: string) {
    if (this.cargando) return;
    this.confirmandoEliminarId = '';
    this.mensaje = '';
    this.error = '';
    this.cargando = true;

    this.pedidoService.eliminarPedido(id).subscribe({
      next: () => {
        this.pedidos = this.pedidos.filter((pedidoItem) => pedidoItem._id !== id);
        this.filtrarPedidos(false);
        this.listarProductos();
        this.mensaje = 'Pedido eliminado correctamente';
        this.cargando = false;
        this.detectorCambios.detectChanges();
      },
      error: (error) => {
        console.error('Error al eliminar pedido', error);
        this.error = error.error?.mensaje || error.error?.error || 'Error al eliminar pedido';
        this.cargando = false;
        this.detectorCambios.detectChanges();
      },
    });
  }

  marcarPagado(pedido: any, popoverId?: string) {
    if (popoverId) this.cerrarPopover(popoverId);
    this.actualizarPago(pedido, 'pagado');
  }

  marcarPendientePago(pedido: any, popoverId?: string) {
    if (popoverId) this.cerrarPopover(popoverId);
    this.actualizarPago(pedido, 'pendiente');
  }

  marcarEntregado(pedido: any, popoverId?: string) {
    if (popoverId) this.cerrarPopover(popoverId);
    this.abrirEntrega(pedido, true);
  }

  marcarPendienteEntrega(pedido: any, popoverId?: string) {
    if (popoverId) this.cerrarPopover(popoverId);
    this.actualizarEntrega(pedido, 'pendiente');
  }

  alternarPagoRapido(pedido: any) {
    if (!pedido || pedido.reservaSolicitudId) return;
    const siguiente = pedido.estadoPago === 'pagado' ? 'pendiente' : 'pagado';
    this.actualizarPago(pedido, siguiente);
  }

  actualizarPago(pedido: any, estadoPago: string, desdeDeshacer = false) {
    if (this.cargando) return;
    this._mensaje = '';
    this.error = '';
    this.cargando = true;

    this.pedidoService.marcarPago(pedido._id, estadoPago).subscribe({
      next: (pedidoActualizado: any) => {
        const index = this.pedidos.findIndex((pedidoItem) => pedidoItem._id === pedido._id);

        if (index !== -1) {
          this.pedidos[index] = pedidoActualizado;
          this.pedidos = [...this.pedidos];
          this.filtrarPedidos(false);
        }

        const clienteNombre = this.obtenerNombreCliente(pedidoActualizado?.clienteId || pedido.clienteId);
        const texto =
          estadoPago === 'pagado'
            ? `Cobro registrado · ${clienteNombre}`
            : `Cobro revertido a pendiente · ${clienteNombre}`;
        this._mensaje = texto;

        if (desdeDeshacer || pedidoActualizado?.reservaSolicitudId) {
          this.toast.exito(texto);
        } else {
          const estadoOpuesto = estadoPago === 'pagado' ? 'pendiente' : 'pagado';
          this.toast.exito(texto, 6500, {
            etiqueta: 'Deshacer',
            callback: () => this.actualizarPago(pedidoActualizado, estadoOpuesto, true),
          });
        }

        this.cargando = false;
        this.detectorCambios.detectChanges();
      },
      error: (error) => {
        console.error('Error al cambiar pago', error);
        this.error = error.error?.mensaje || error.error?.error || 'Error al cambiar pago';
        this.cargando = false;
        this.detectorCambios.detectChanges();
      },
    });
  }

  actualizarEntrega(pedido: any, estadoEntrega: string) {
    if (this.cargando) return;
    this.mensaje = '';
    this.error = '';
    this.cargando = true;

    this.pedidoService.marcarEntrega(pedido._id, estadoEntrega).subscribe({
      next: (pedidoActualizado: any) => {
        const index = this.pedidos.findIndex((pedidoItem) => pedidoItem._id === pedido._id);

        if (index !== -1) {
          this.pedidos[index] = pedidoActualizado;
          this.pedidos = [...this.pedidos];
          this.filtrarPedidos(false);
        }

        this.mensaje = 'Estado de entrega actualizado correctamente';
        this.cargando = false;
        this.detectorCambios.detectChanges();
      },
      error: (error) => {
        console.error('Error al cambiar entrega', error);
        this.error = error.error?.mensaje || error.error?.error || 'Error al cambiar entrega';
        this.cargando = false;
        this.detectorCambios.detectChanges();
      },
    });
  }

  filtrarPedidos(reiniciarPagina = true) {
    const q = this.normalizar(this.filtroProducto);

    this.pedidosFiltrados = this.pedidos.filter((pedidoItem) => {
      const pedidoLiveId = String(this.obtenerId(pedidoItem.liveId) || '');
      const pedidoClienteId = String(this.obtenerId(pedidoItem.clienteId) || '');
      const producto = this.normalizar(String(pedidoItem.producto || ''));
      const notas = this.normalizar(String(pedidoItem.observaciones || ''));
      const clienteNom = this.normalizar(this.obtenerNombreCliente(pedidoItem.clienteId));
      const lugarEntrega = this.normalizar(String(pedidoItem.planEntrega?.lugar || ''));

      let coincideLive = true;
      if (this.filtroLiveId === 'directa') {
        coincideLive = !pedidoItem.liveId;
      } else if (this.filtroLiveId) {
        coincideLive = pedidoLiveId === String(this.filtroLiveId);
      }

      const coincideCliente =
        !this.filtroClienteId || pedidoClienteId === String(this.filtroClienteId);

      let coincideModalidad = true;
      const tipoPlan = pedidoItem.planEntrega?.tipo;
      if (this.filtroModalidadEntrega === 'sin_programar') {
        coincideModalidad = !this.tieneEntregaCompleta(pedidoItem);
      } else if (this.filtroModalidadEntrega === 'local') {
        coincideModalidad = tipoPlan === 'local';
      } else if (this.filtroModalidadEntrega === 'punto_comun') {
        coincideModalidad = tipoPlan === 'punto_comun' || tipoPlan === 'zona_comun';
      } else if (this.filtroModalidadEntrega === 'encomienda') {
        coincideModalidad = tipoPlan === 'encomienda';
      }

      const cod = this.normalizar(this.obtenerCodigoPieza(pedidoItem));
      const coincideTexto =
        !q ||
        producto.includes(q) ||
        cod.includes(q) ||
        clienteNom.includes(q) ||
        notas.includes(q) ||
        lugarEntrega.includes(q);

      let coincideOperativo = true;
      if (this.filtroOperativo === '') {
        coincideOperativo = pedidoItem.estadoEntrega !== 'entregado';
      } else if (this.filtroOperativo === 'por-cobrar') {
        coincideOperativo = pedidoItem.estadoPago === 'pendiente' && pedidoItem.estadoEntrega !== 'entregado';
      } else if (this.filtroOperativo === 'por-entregar') {
        coincideOperativo = pedidoItem.estadoEntrega === 'pendiente';
      } else if (this.filtroOperativo === 'entregados') {
        coincideOperativo = pedidoItem.estadoEntrega === 'entregado';
      }

      return coincideLive && coincideCliente && coincideModalidad && coincideTexto && coincideOperativo;
    });

    if (reiniciarPagina) {
      this.paginaActual = 1;
    } else {
      const totalPaginas = Math.max(
        1,
        Math.ceil(this.pedidosFiltrados.length / Math.max(1, this.elementosPorPagina)),
      );
      if (this.paginaActual > totalPaginas) {
        this.paginaActual = totalPaginas;
      }
    }
  }

  limpiarFiltros() {
    this.filtroLiveId = '';
    this.filtroClienteId = '';
    this.filtroModalidadEntrega = '';
    this.filtroProducto = '';
    this.filtroOperativo = '';
    this.filtrarPedidos(true);
  }

  esClienteSinRegistro(clienteId: any): boolean {
    if (clienteId && clienteId.nombre) return false;
    const id = String(this.obtenerId(clienteId) || '').trim();
    if (!id) return true;
    const cliente = this.clientes.find((c) => String(c._id) === id);
    return !cliente && OBJECT_ID_REGEX.test(id);
  }

  obtenerNombreCliente(clienteId: any): string {
    if (clienteId && clienteId.nombre) {
      return clienteId.nombre;
    }

    const id = String(this.obtenerId(clienteId) || '').trim();
    const cliente = this.clientes.find((clienteItem) => String(clienteItem._id) === id);

    if (cliente) return cliente.nombre;
    if (!id || OBJECT_ID_REGEX.test(id)) return 'Cliente sin registro';
    return id;
  }

  obtenerNombreLive(liveId: any): string {
    if (!liveId) return 'Venta directa';
    if (liveId && liveId.nombre) {
      return liveId.nombre;
    }

    const id = this.obtenerId(liveId);
    const live = this.lives.find(
      (liveItem) => String(this.obtenerId(liveItem._id)) === String(id),
    );

    if (live) {
      return live.nombre;
    }

    if (this.liveActivo && String(this.liveActivo._id) === String(id)) {
      return this.liveActivo.nombre;
    }

    return 'Transmisión anterior';
  }

  obtenerCodigoPieza(pedidoItem: any): string {
    const prodId = this.obtenerId(pedidoItem?.productoId);
    if (!prodId) return '';
    const prod = this.productos.find((p) => String(this.obtenerId(p._id)) === String(prodId));
    return prod?.codigo || '';
  }

  obtenerId(valor: any) {
    return valor && valor._id ? valor._id : valor;
  }

  calcularTotal(pedido: any): number {
    if (!pedido?._id && pedido?.totalImporte === undefined) {
      return (Number(pedido?.cantidad) || 0) * (Number(pedido?.precio) || 0);
    }
    if (pedido?.totalImporte !== undefined) {
      return Number(pedido.totalImporte) || 0;
    }
    return (Number(pedido?.cantidad) || 0) * (Number(pedido?.precio) || 0);
  }

  formatearMonto(valor: any): string {
    const n = Number(valor ?? 0);
    if (Number.isNaN(n)) return '0.00';
    return n.toLocaleString('es-HN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  limpiarFormulario() {
    this.piezaSeleccionada = null;
    this.busquedaPieza = '';
    this.pedido = {
      productoId: '',
      clienteId: '',
      liveId: this.liveActivo ? this.liveActivo._id : '',
      producto: '',
      cantidad: 1,
      precio: 0,
      estadoPago: 'pendiente',
      estadoEntrega: 'pendiente',
      observaciones: '',
    };
  }

  cerrarSesion() {
    this.authService.logout();
  }

  private normalizar(valor: string): string {
    return valor
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }
}
