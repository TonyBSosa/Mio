import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { PwaService } from './pwa.service';

export const networkStateInterceptor: HttpInterceptorFn = (req, next) => {
  const pwa = inject(PwaService);
  return next(req).pipe(catchError((error: unknown) => {
    const api = req.url === environment.apiUrl || req.url.startsWith(environment.apiUrl + '/');
    if (api && error instanceof HttpErrorResponse && (error.status === 0 || error.status === 504)) pwa.sinConexion();
    return throwError(() => error);
  }));
};
