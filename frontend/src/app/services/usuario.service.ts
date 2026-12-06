import { environment } from '../../environments/environment';
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { AuthService } from './auth.service';
export type AdminAction =
  | 'bloquear'
  | 'desbloquear'
  | 'suspender'
  | 'banear'
  | 'revocar-sesiones'
  | 'reenviar-verificacion'
  | 'recuperar-password';
export interface AdminUser {
  _id: string;
  nombre: string;
  email?: string;
  telefono?: string;
  rol: string;
  roles: string[];
  estado: string;
  hasta?: string;
  emailVerifiedAt: string | null;
  authenticationMode: string;
  protegida: boolean;
  createdAt: string;
  updatedAt: string;
}
export interface AdminAudit {
  _id: string;
  actorId?: string;
  actorTipo: string;
  accion: string;
  motivo: string;
  fecha: string;
  resultado: string;
  detalle?: string;
  anterior?: { estado: string };
  posterior?: { estado: string; hasta?: string };
}
export interface Page<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
}
@Injectable({ providedIn: 'root' })
export class UsuarioService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private api = environment.apiUrl + '/usuarios';
  private options() {
    return { headers: new HttpHeaders({ Authorization: 'Bearer ' + this.auth.getToken() }) };
  }
  listarUsuarios(filters: Record<string, string | number> = {}) {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(filters))
      if (value !== '') params = params.set(key, String(value));
    return this.http.get<Page<AdminUser>>(this.api, { ...this.options(), params });
  }
  detalle(id: string) {
    return this.http.get<AdminUser>(this.api + '/' + id, this.options());
  }
  historial(id: string, page = 1) {
    return this.http.get<Page<AdminAudit>>(this.api + '/' + id + '/historial', {
      ...this.options(),
      params: new HttpParams().set('page', page).set('limit', 10),
    });
  }
  accion(id: string, action: AdminAction, motivo: string, hasta?: string) {
    return this.http.post<{ usuario: AdminUser; resultado: string; detalle?: string }>(
      this.api + '/' + id + '/acciones/' + action,
      { motivo, ...(action === 'suspender' ? { hasta } : {}) },
      this.options(),
    );
  }
}
