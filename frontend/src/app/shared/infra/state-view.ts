import { Component, Input } from '@angular/core';

export type InfraViewState = 'ready' | 'loading' | 'empty' | 'error' | 'stale' | 'unavailable';

@Component({
  selector: 'infra-state-view',
  standalone: true,
  template: `
    @if (state === 'loading') {
      <div class="state-box" role="status" aria-live="polite">
        <span class="spinner" aria-hidden="true"></span>
        <span>{{ message || 'Consultando métricas...' }}</span>
      </div>
    } @else if (state === 'error') {
      <div class="state-box state-box--error" role="alert">
        <strong>Error de consulta</strong>
        <p>{{ message || 'No se pudieron obtener las métricas.' }}</p>
      </div>
    } @else if (state === 'stale') {
      <div class="state-box state-box--warn" role="status">
        <strong>Datos desactualizados</strong>
        <p>{{ message || 'La última actualización superó la ventana esperada.' }}</p>
      </div>
    } @else if (state === 'empty' || state === 'unavailable') {
      <div class="state-box">
        <strong>{{ state === 'unavailable' ? 'Información no disponible' : 'Sin registros en este periodo' }}</strong>
        <p>{{ message || 'Aún no existen mediciones reales para mostrar en esta vista.' }}</p>
      </div>
    } @else {
      <ng-content />
    }
  `,
  styles: [`
    .state-box {
      padding: 18px 16px;
      border: 1px dashed var(--border-strong);
      border-radius: 10px;
      background: var(--surface-subtle);
      color: var(--ink-secondary);
      font-size: 13px;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .state-box p { margin: 0; color: var(--muted); }
    .state-box--error { border-color: var(--danger-border); background: var(--danger-soft); color: var(--danger); }
    .state-box--warn { border-color: var(--warning-border); background: var(--warning-soft); color: var(--warning); }
    .spinner {
      width: 16px; height: 16px; border: 2px solid var(--border-strong);
      border-top-color: var(--brand); border-radius: 50%; animation: spin 0.7s linear infinite;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
  `],
})
export class StateViewComponent {
  @Input() state: InfraViewState = 'ready';
  @Input() message = '';
}
