import { ErrorHandler, Injectable, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ToastService } from './toast.service';

@Injectable()
export class AppErrorHandler implements ErrorHandler {
  private readonly toast = inject(ToastService);
  private readonly seen = new WeakSet<object>();
  handleError(error: unknown): void {
    if (error !== null && typeof error === 'object') {
      if (this.seen.has(error)) return;
      this.seen.add(error);
    }
    const status = error instanceof HttpErrorResponse ? error.status : undefined;
    const category = status === undefined ? 'unexpected' : status === 0 ? 'connectivity' :
      [401, 403].includes(status) ? 'authorization' : status < 500 ? 'validation' : 'remote_service';
    // Diagnóstico LOCAL: sin enviar telemetría, URLs, payloads, mensajes o stacks.
    const record = JSON.stringify({ timestamp: new Date().toISOString(), component: 'angular',
      event: 'unhandled_error', category, ...(status !== undefined ? { status } : {}) });
    if (category === 'unexpected') {
      console.error(record);
      this.toast.error('Ocurrió un problema inesperado. Consulta el estado de la operación antes de repetirla.');
    } else console.warn(record);
  }
}
