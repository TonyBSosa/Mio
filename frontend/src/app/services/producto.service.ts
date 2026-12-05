import { environment } from '../../environments/environment';
import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';

import { AuthService } from './auth.service';

@Injectable({
  providedIn: 'root',
})
export class ProductoService {
  private apiUrl = `${environment.apiUrl}/productos`;

  constructor(
    private http: HttpClient,
    private authService: AuthService,
  ) {}

  private getHeaders() {
    const token = this.authService.getToken();

    return {
      headers: new HttpHeaders({
        Authorization: `Bearer ${token}`,
      }),
    };
  }

  listarProductos() {
    return this.http.get<any[]>(this.apiUrl, this.getHeaders());
  }

  buscarDisponibles(q = '', pagina = 1, categoria = '') {
    return this.http.get<{ articulos: any[]; hayMas: boolean; pagina: number }>(
      `${this.apiUrl}/disponibles`, { ...this.getHeaders(), params: { q, pagina, categoria } },
    );
  }

  categoriasDisponibles() {
    return this.http.get<{ categorias: string[] }>(this.apiUrl + '/categorias-disponibles', this.getHeaders());
  }

  crearProducto(producto: any, operacion?: string) {
    const opciones = this.getHeaders();
    if (operacion) opciones.headers = opciones.headers.set('Idempotency-Key', operacion);
    return this.http.post(this.apiUrl, producto, opciones);
  }

  actualizarProducto(id: string, producto: any) {
    return this.http.put(`${this.apiUrl}/${id}`, producto, this.getHeaders());
  }

  cambiarEstado(id: string, estado: string) {
    return this.http.patch(
      `${this.apiUrl}/${id}/estado`,
      { estado },
      this.getHeaders(),
    );
  }

  eliminarProducto(id: string) {
    return this.http.delete(`${this.apiUrl}/${id}`, this.getHeaders());
  }
}
