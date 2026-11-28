import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ModalComponent } from '../ui/modal/modal';
import { StatusBadgeComponent } from '../ui/status-badge/status-badge';

export interface PlanEntregaForm {
  tipo: 'local' | 'punto_comun' | 'zona_comun' | 'encomienda';
  soloModalidad?: boolean;
  lugar: string;
  fecha: string;
  googleMapsUrl?: string;
  fotoLocalUrl?: string;
  horario?: string;
  instrucciones?: string;
  empresaEnvio?: string;
  costoEnvio?: number | string;
  estadoCobroEnvio?: 'por_cobrar' | 'pagado';
  numeroGuia?: string;
  notificadoEn?: string;
}

export interface PuntoEntregaSugerido {
  etiqueta: string;
  lugar: string;
  googleMapsUrl?: string;
  fecha?: string;
  horario?: string;
  instrucciones?: string;
  cantidadEnFecha?: number;
}

export interface ConfirmarEntregaPayload {
  enviarWhatsApp: boolean;
  cobrarPendientes: boolean;
}

interface OpcionModalidadTab {
  tipo: 'local' | 'punto_comun' | 'encomienda';
  etiqueta: string;
  resumen: string;
  activaEnTienda: boolean;
}

@Component({
  selector: 'mio-entrega-dialog',
  standalone: true,
  imports: [FormsModule, ModalComponent, StatusBadgeComponent],
  templateUrl: './entrega-dialog.html',
  styleUrl: './entrega-dialog.css',
})
export class EntregaDialog implements OnChanges {
  @Input() open = false;
  @Input() confirmando = false;
  @Input() subtitle = '';
  @Input() error = '';
  @Input() guardando = false;
  @Input() plan: PlanEntregaForm = {
    tipo: 'local',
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

  @Input() pedidoActual: any = null;
  @Input() articulosConfirmando: any[] = [];
  @Input() montoPendienteConfirmacion = 0;
  @Input() clienteActual: any = null;
  @Input() tieneClienteAsociado = false;
  @Input() localTiendaConfig: any = null;
  @Input() encomiendaTiendaConfig: any = null;
  @Input() puntoComunTiendaConfig: any = null;
  @Input() puntosSugeridos: PuntoEntregaSugerido[] = [];

  @Input() pedidosMismoCliente: any[] = [];
  @Input() otrosPedidosPendientes: any[] = [];
  @Input() pedidosSeleccionadosLote: string[] = [];

  @Input() conteoPuntoComunEnFecha = 0;

  @Input() telefonoEdicion = '';
  @Input() guardandoTelefono = false;
  @Input() mensajePreview = '';
  @Input() tieneSaldoPendienteAviso = false;

  @Output() closed = new EventEmitter<void>();
  @Output() guardar = new EventEmitter<boolean>();
  @Output() confirmar = new EventEmitter<ConfirmarEntregaPayload>();
  @Output() guardarSoloModalidad = new EventEmitter<void>();
  @Output() irConfigurarLocal = new EventEmitter<void>();
  @Output() tipoChange = new EventEmitter<PlanEntregaForm['tipo']>();
  @Output() aplicarLocalTienda = new EventEmitter<void>();
  @Output() aplicarPuntoSugerido = new EventEmitter<PuntoEntregaSugerido>();
  @Output() togglePedidoLote = new EventEmitter<string>();
  @Output() seleccionarTodosCliente = new EventEmitter<void>();
  @Output() guardarTelefonoCliente = new EventEmitter<string>();

  fotoError = false;
  mostrarOtrosClientesLote = false;
  enviarWhatsAppAlGuardar = false;
  cobrarAlConfirmar = false;

  ngOnChanges(changes: SimpleChanges) {
    if (changes['open'] && this.open) {
      this.fotoError = false;
      this.mostrarOtrosClientesLote = false;
      this.cobrarAlConfirmar = false;
      this.enviarWhatsAppAlGuardar = this.puedeNotificarWhatsApp && !this.plan?.notificadoEn;
    }
    if (changes['clienteActual'] && this.open && this.puedeNotificarWhatsApp && !this.plan?.notificadoEn) {
      this.enviarWhatsAppAlGuardar = true;
    }
  }

  get tipoNormalizado(): 'local' | 'punto_comun' | 'encomienda' {
    if (this.plan.tipo === 'local') return 'local';
    if (this.plan.tipo === 'encomienda') return 'encomienda';
    return 'punto_comun';
  }

  get opcionesModalidad(): OpcionModalidadTab[] {
    const base: OpcionModalidadTab[] = [
      {
        tipo: 'local',
        etiqueta: 'Local propio',
        resumen: 'Retiro en tienda',
        activaEnTienda: Boolean(this.localTiendaConfig?.activo),
      },
      {
        tipo: 'punto_comun',
        etiqueta: 'Punto en común',
        resumen: 'Jornada por lotes',
        activaEnTienda: Boolean(this.puntoComunTiendaConfig?.activo),
      },
      {
        tipo: 'encomienda',
        etiqueta: 'Encomienda',
        resumen: 'Envío individual',
        activaEnTienda: Boolean(this.encomiendaTiendaConfig?.activo),
      },
    ];
    const hayAlgunaActiva = base.some((op) => op.activaEnTienda);
    if (!hayAlgunaActiva) return base;
    return [
      ...base.filter((op) => op.activaEnTienda),
      ...base.filter((op) => !op.activaEnTienda),
    ];
  }

  get hayModalidadesConfiguradasEnTienda(): boolean {
    return Boolean(
      this.localTiendaConfig?.activo ||
      this.puntoComunTiendaConfig?.activo ||
      this.encomiendaTiendaConfig?.activo,
    );
  }

  get empresasSugeridas(): string[] {
    const raw = String(this.encomiendaTiendaConfig?.empresas || '');
    return raw
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, 6);
  }

  cambiarTipo(nuevoTipo: 'local' | 'punto_comun' | 'encomienda') {
    if (this.guardando) return;
    this.plan.tipo = nuevoTipo;
    this.fotoError = false;
    this.tipoChange.emit(nuevoTipo);
  }

  onTabKeydown(event: KeyboardEvent, index: number) {
    const lista = this.opcionesModalidad;
    if (!lista.length) return;
    let nextIdx = -1;
    if (event.key === 'ArrowRight') nextIdx = (index + 1) % lista.length;
    else if (event.key === 'ArrowLeft') nextIdx = (index - 1 + lista.length) % lista.length;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = lista.length - 1;

    if (nextIdx !== -1) {
      event.preventDefault();
      const siguiente = lista[nextIdx];
      this.cambiarTipo(siguiente.tipo);
      const btn = typeof document !== 'undefined' ? document.getElementById(`entrega-tab-${siguiente.tipo}`) : null;
      btn?.focus();
    }
  }

  seleccionarEmpresaSugerida(empresa: string) {
    this.plan.empresaEnvio = empresa;
  }

  limpiarFechaLocal() {
    this.plan.fecha = '';
  }

  ejecutarGuardadoPrincipal() {
    const enviar = this.puedeNotificarWhatsApp && this.enviarWhatsAppAlGuardar;
    this.guardar.emit(enviar);
  }

  ejecutarConfirmacion() {
    if (this.confirmar.observed) {
      this.confirmar.emit({
        enviarWhatsApp: false,
        cobrarPendientes: this.cobrarAlConfirmar && this.montoPendienteConfirmacion > 0,
      });
    } else {
      this.guardar.emit(false);
    }
  }

  get tieneLocalConfigurado(): boolean {
    return Boolean(this.localTiendaConfig?.direccion && String(this.localTiendaConfig.direccion).trim());
  }

  estaSeleccionadoLote(id: string): boolean {
    return this.pedidosSeleccionadosLote.includes(String(id));
  }

  etiquetaModalidad(tipo?: string): string {
    if (tipo === 'local') return 'Local propio';
    if (tipo === 'encomienda') return 'Encomienda';
    return 'Punto en común';
  }

  fechaEntrega(fecha?: string): string {
    if (!fecha) return '';
    const [ano, mes, dia] = fecha.split('-');
    return dia && mes && ano ? `${dia}/${mes}/${ano}` : fecha;
  }

  formatearMonto(valor: any): string {
    const n = Number(valor ?? 0);
    if (Number.isNaN(n)) return '0.00';
    return n.toLocaleString('es-HN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  obtenerFotoLocal(): string {
    const raw = String(this.localTiendaConfig?.fotoUrl || this.plan.fotoLocalUrl || '').trim();
    if (!raw || this.fotoError) return '';
    if (raw.startsWith('http://') || raw.startsWith('https://') || raw.startsWith('/') || raw.startsWith('data:')) {
      return raw;
    }
    return `https://${raw}`;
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

  get puedeNotificarWhatsApp(): boolean {
    const tel = String(this.clienteActual?.telefono || '').replace(/[^\d]/g, '');
    return Boolean(this.tieneClienteAsociado && tel.length >= 8);
  }

  get motivoBloqueoWhatsApp(): string {
    if (!this.tieneClienteAsociado) {
      return 'Este pedido no tiene un cliente registrado asociado para enviar mensaje directo.';
    }
    const tel = String(this.clienteActual?.telefono || '').replace(/[^\d]/g, '');
    if (tel.length < 8) {
      return 'Guarda el teléfono del cliente arriba para habilitar el aviso directo por WhatsApp.';
    }
    return '';
  }

  get etiquetaBotonGuardar(): string {
    if (this.guardando) return 'Guardando…';
    const totalPedidos = this.pedidosSeleccionadosLote.length + 1;
    const sufijoLote = totalPedidos > 1 ? ` (${totalPedidos} artículos)` : '';
    if (this.puedeNotificarWhatsApp && this.enviarWhatsAppAlGuardar) {
      return `Guardar y avisar por WhatsApp${sufijoLote}`;
    }
    return totalPedidos > 1 ? `Guardar entrega${sufijoLote}` : 'Guardar entrega';
  }
}
