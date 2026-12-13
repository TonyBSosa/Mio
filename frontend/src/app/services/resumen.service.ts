import { environment } from '../../environments/environment';
import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { AuthService } from './auth.service';

export interface FiltrosResumen { liveId: string; desde?: string; hasta?: string; }
export function fechaHonduras(value = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Tegucigalpa', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(value);
  const get = (type: string) => parts.find(p => p.type === type)!.value;
  return get('year') + '-' + get('month') + '-' + get('day');
}
export function finDiaHonduras(value = new Date()): string {
  const next = new Date(fechaHonduras(value) + 'T06:00:00.000Z');
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString();
}
@Injectable({providedIn: 'root'})
export class ResumenService {
  private apiUrl = environment.apiUrl + '/resumen';
  constructor(private http: HttpClient, private authService: AuthService) {}
  private getHeaders() {
    return { headers: new HttpHeaders({ Authorization: 'Bearer ' + this.authService.getToken() }) };
  }
  private params(filtros?: FiltrosResumen) {
    const params: Record<string,string> = {finDia: finDiaHonduras()};
    if (filtros) {
      params['liveId'] = filtros.liveId;
      if (filtros.desde) params['desde'] = filtros.desde;
      if (filtros.hasta) params['hasta'] = filtros.hasta;
    }
    return params;
  }
  obtenerIndicadores(filtros?: FiltrosResumen) {
    return this.http.get<any>(this.apiUrl + '/indicadores', {...this.getHeaders(), params:this.params(filtros)});
  }
  exportarPedidos(filtros: FiltrosResumen) {
    return this.http.get(this.apiUrl + '/exportar', {...this.getHeaders(),params:this.params(filtros),responseType:'blob'});
  }
  obtenerResumenPorLive(liveId: string) {
    return this.http.get(this.apiUrl + '/live/' + liveId, this.getHeaders());
  }
}
