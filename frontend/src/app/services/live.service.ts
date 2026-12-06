import { environment } from '../../environments/environment';
import { Injectable, signal } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { tap } from 'rxjs';

import { AuthService } from './auth.service';

@Injectable({
  providedIn: 'root',
})
export class LiveService {
  private apiUrl = `${environment.apiUrl}/lives`;
  readonly tieneLiveActivo = signal(false);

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

  listarLives() {
    return this.http.get<any[]>(this.apiUrl, this.getHeaders());
  }

  obtenerLiveActivo() {
    return this.http.get(`${this.apiUrl}/activo/actual`, this.getHeaders()).pipe(
      tap({
        next: (live: any) =>
          this.tieneLiveActivo.set(Boolean(live && (!live.estado || live.estado === 'activo'))),
        error: () => this.tieneLiveActivo.set(false),
      }),
    );
  }

  crearLive(live: any) {
    return this.http.post(this.apiUrl, live, this.getHeaders());
  }

  actualizarLive(id: string, live: any) {
    return this.http.put(`${this.apiUrl}/${id}`, live, this.getHeaders());
  }

  cambiarEstado(id: string, estado: string) {
    return this.http
      .patch(`${this.apiUrl}/${id}/estado`, { estado }, this.getHeaders())
      .pipe(
        tap((live: any) =>
          this.tieneLiveActivo.set(Boolean(live && live.estado === 'activo')),
        ),
      );
  }

  eliminarLive(id: string) {
    return this.http.delete(`${this.apiUrl}/${id}`, this.getHeaders());
  }
}
