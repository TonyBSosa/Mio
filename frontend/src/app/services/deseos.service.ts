import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';
@Injectable({ providedIn: 'root' })
export class DeseosService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private url = environment.apiUrl + '/deseos';
  private opciones() {
    return { headers: { Authorization: 'Bearer ' + this.auth.getToken() } };
  }
  listar(vendedorId: string) {
    return this.http.get<{ productoIds: string[] }>(this.url, {
      ...this.opciones(),
      params: { vendedorId },
    });
  }
  guardar(id: string) {
    return this.http.put<{ guardado: boolean }>(this.url + '/' + id, {}, this.opciones());
  }
  quitar(id: string) {
    return this.http.delete<{ guardado: boolean }>(this.url + '/' + id, this.opciones());
  }
  perfil(pagina = 1) {
    return this.http.get<{ articulos: any[]; total: number; pagina: number }>(
      this.url + '/perfil', { ...this.opciones(), params: { pagina } },
    );
  }
  vendedor(pagina = 1) {
    return this.http.get<{ articulos: any[]; total: number; pagina: number }>(
      this.url + '/vendedor',
      { ...this.opciones(), params: { pagina } },
    );
  }
}
