import { HttpContextToken, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { PwaService } from './pwa.service';

// Solo consultas opcionales explícitas; las operaciones comerciales conservan el bloqueo.
export const CONSULTA_OPCIONAL = new HttpContextToken<boolean>(() => false);

export const networkStateInterceptor: HttpInterceptorFn = (req, next) => {
  const pwa = inject(PwaService);
  return next(req).pipe(catchError((error: unknown) => {
    const api = req.url === environment.apiUrl || req.url.startsWith(environment.apiUrl + '/');
    if (api && !req.context.get(CONSULTA_OPCIONAL) && error instanceof HttpErrorResponse && (error.status === 0 || error.status === 504)) pwa.sinConexion();
    return throwError(() => error);
  }));
};
