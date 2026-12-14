import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpContext } from '@angular/common/http';
import { catchError, map, of, tap, timeout } from 'rxjs';
import { CONSULTA_OPCIONAL } from './network-state.interceptor';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class AccountPolicyService {
  private readonly http = inject(HttpClient);
  readonly enabled = signal(false);
  load() {
    return this.http.get<{ enabled: boolean }>(`${environment.apiUrl}/auth/role-policy`, { context: new HttpContext().set(CONSULTA_OPCIONAL, true) }).pipe(
      timeout(5000),
      map(policy => policy.enabled === true),
      catchError(() => of(false)),
      tap(enabled => this.enabled.set(enabled)),
    );
  }
}
