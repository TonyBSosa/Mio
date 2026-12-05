import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { timeout } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';

export interface SolicitudApartado {
  _id: string;
  productoId: string;
  vendedorId?: string;
  productoNombre: string;
  productoCodigo: string;
  compradorId?: string;
  compradorNombre: string;
  compradorTelefono?: string;
  telefonoCompartidoEn?: string;
  usernameObservado?: string;
  tiendaNombre: string;
  liveId?: string;
  canalOrigen?: 'manual' | 'vitrina' | 'live';
  estado: 'pendiente' | 'confirmada' | 'rechazada' | 'expirada' | 'comprobante_en_revision' | 'comprobante_rechazado' | 'pagada' | 'cancelada';
  compradorConfirmadoEn?: string | null;
  confirmacionCompraId?: string | null;
  canceladoEn?: string;
  aceptacionModo?: 'manual' | 'automatica';
  reclamacionHoras?: 12 | 24 | 48;
  reclamableHasta?: string;
  precioRegistrado?: number;
  precioConfirmado?: number;
  confirmadoEn?: string;
  rechazadoEn?: string;
  venceEn?: string;
  plazoReservaDias?: 3 | 7;
  esPrueba?: boolean;
  expiradoEn?: string;
  inventarioLiberado?: boolean;
  calculadoEn?: string;
  tiempoRestanteSegundos?: number | null;
  comprobanteRecibidoEn?: string;
  comprobanteActualId?: string;
  corregirHasta?: string;
  pagadoEn?: string;
  pedidoId?: string;
  estadoEntrega?: 'pendiente' | 'entregado';
  planEntrega?: {
    tipo: 'local' | 'zona_comun' | 'punto_comun' | 'encomienda';
    soloModalidad?: boolean;
    lugar?: string;
    fecha?: string;
    googleMapsUrl?: string;
    fotoLocalUrl?: string;
    horario?: string;
    instrucciones?: string;
    empresaEnvio?: string;
    costoEnvio?: number;
    estadoCobroEnvio?: 'por_cobrar' | 'pagado';
    numeroGuia?: string;
    notificadoEn?: string;
  };
  createdAt: string;
}

export interface ConfiguracionReserva {
  plazoReservaDias: 3 | 7;
  confirmacionPruebaHabilitada: boolean;
  motivo: string;
}

@Injectable({ providedIn: 'root' })
export class SolicitudApartadoService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly url = `${environment.apiUrl}/solicitudes-apartado`;
  private opciones() { return { headers: { Authorization: `Bearer ${this.auth.getToken()}` } }; }

  crear(productoId: string, compartirTelefono = false) {
    return this.http.post<SolicitudApartado>(this.url, { productoId, ...(compartirTelefono ? { compartirTelefono: true } : {}) }, this.opciones()).pipe(timeout(15000));
  }
  listar() {
    return this.http.get<SolicitudApartado[]>(this.url, this.opciones()).pipe(timeout(15000));
  }
  cancelar(id: string) {
    return this.http.patch<SolicitudApartado>(`${this.url}/${id}/cancelar`, {}, this.opciones()).pipe(timeout(15000));
  }
  configuracion() {
    return this.http.get<ConfiguracionReserva>(`${this.url}/configuracion`, this.opciones()).pipe(timeout(15000));
  }
  guardarPlazo(plazoReservaDias: number) {
    return this.http.patch<ConfiguracionReserva>(`${this.url}/configuracion`, { plazoReservaDias }, this.opciones()).pipe(timeout(15000));
  }
  resolver(id: string, accion: 'confirmar' | 'rechazar') {
    return this.http.patch<SolicitudApartado>(`${this.url}/${id}/${accion}`, {}, this.opciones()).pipe(timeout(15000));
  }
}
