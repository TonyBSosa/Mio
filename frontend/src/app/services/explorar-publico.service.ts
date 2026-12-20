import { environment } from '../../environments/environment';
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';

export interface VendedorPublico {
  vendedorId: string; nombrePublico: string; descripcion: string;
  facebook: string; instagram: string; tiktok: string; whatsapp: string; enlaceLive: string;
}
export interface EventoPublico {
  _id: string; vendedorId: string; nombrePublico: string; nombre: string;
  descripcion?: string; fecha?: string; estado: 'activo' | 'programado';
}
export interface BusquedaPublica { vendedores: VendedorPublico[]; eventos: EventoPublico[]; }

@Injectable({
  providedIn: 'root',
})
export class ExplorarPublicoService {
  private apiUrl = `${environment.apiUrl}/public/explorar`;

  constructor(private http: HttpClient) {}

  listarVendedores() {
    return this.http.get<VendedorPublico[]>(`${this.apiUrl}/vendedores`);
  }

  listarEventos() {
    return this.http.get<EventoPublico[]>(`${this.apiUrl}/eventos`);
  }

  buscar(texto: string) {
    return this.http.get<BusquedaPublica>(`${this.apiUrl}/buscar?texto=${encodeURIComponent(texto)}`);
  }
}
