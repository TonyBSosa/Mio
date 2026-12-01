import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { AuthService } from './auth.service';
import { environment } from '../../environments/environment';
export interface ReservaLinea {
  esPrueba?: boolean;
  reservaId: string;
  solicitudId?: string;
  productoId: string;
  producto: string;
  codigo: string;
  cantidad: number;
  precioCentavos: number | null;
  estado: string;
  etapa: string;
  venceEn?: string;
  reservadoEn?: string;
  solicitadoEn?: string;
  liveId?: string;
  compradorConfirmadoEn?: string;
  confirmacionCompraId?: string;
  estadoPago?: string;
  estadoEntrega?: string;
}
export interface GrupoCompras {
  vendedorId: string;
  tienda: string;
  reservas: ReservaLinea[];
  solicitudesPendientes: ReservaLinea[];
  historico: ReservaLinea[];
  totalActivoCentavos: number;
}
export interface CompraQuote {
  vendedorId: string;
  reservaIds: string[];
  lineas: ReservaLinea[];
  totalCentavos: number;
  pagoGenerado: false;
}
@Injectable({ providedIn: 'root' })
export class CarritoService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private options() {
    return { headers: new HttpHeaders({ Authorization: `Bearer ${this.auth.getToken()}` }) };
  }
  consultar() {
    return this.http.get<{ vendedores: GrupoCompras[] }>(
      `${environment.apiUrl}/carrito`,
      this.options(),
    );
  }
  operar(action: 'revisar' | 'confirmar' | 'cancelar', vendedorId: string, reservaIds: string[]) {
    return this.http.post<CompraQuote & { confirmacionId?: string; repetida?: boolean; estadosReservas?: { estado: string }[] }>(
      `${environment.apiUrl}/carrito/${action}`,
      { vendedorId, reservaIds },
      this.options(),
    );
  }
}
