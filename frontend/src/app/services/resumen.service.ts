import { environment } from '../../environments/environment';
import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';

import { AuthService } from './auth.service';

@Injectable({
  providedIn: 'root',
})
export class ResumenService {
  private apiUrl = `${environment.apiUrl}/resumen`;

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

  obtenerIndicadores() {
    const fin = new Date();
    fin.setHours(24, 0, 0, 0);
    return this.http.get<any>(`${this.apiUrl}/indicadores`, { ...this.getHeaders(), params: { finDia: fin.toISOString() } });
  }

  obtenerResumenPorLive(liveId: string) {
    return this.http.get(`${this.apiUrl}/live/${liveId}`, this.getHeaders());
  }
}
