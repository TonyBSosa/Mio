import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CurrencyCode, InfraPeriod } from '../../models/infra.models';

@Component({
  selector: 'infra-controls-bar',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="controls-bar">
      <div class="control-group">
        <label for="infra-period-select" class="sr-only">Periodo</label>
        <select
          id="infra-period-select"
          [ngModel]="period"
          (ngModelChange)="periodChange.emit($event)"
          class="ctrl-select"
        >
          <option value="realtime">Tiempo real</option>
          <option value="15m">Últimos 15 min</option>
          <option value="1h">Última hora</option>
          <option value="today">Hoy</option>
          <option value="7d">Últimos 7 días</option>
          <option value="30d">Últimos 30 días</option>
          <option value="90d">Últimos 90 días</option>
          <option value="custom">Personalizado</option>
        </select>
      </div>

      <div class="currency-toggle" role="group" aria-label="Moneda">
        <button type="button" class="ctrl-btn" [class.active]="currency === 'USD'" (click)="currencyChange.emit('USD')">
          USD ($)
        </button>
        <button type="button" class="ctrl-btn" [class.active]="currency === 'HNL'" (click)="currencyChange.emit('HNL')">
          HNL (L)
        </button>
      </div>

      <button type="button" class="ctrl-btn" (click)="toggleDark.emit()" [attr.aria-pressed]="darkMode">
        {{ darkMode ? 'Modo claro' : 'Modo oscuro' }}
      </button>

      @if (canUseSynthetic) {
        <button
          type="button"
          class="ctrl-btn"
          [class.ctrl-btn--sim]="syntheticMode"
          (click)="syntheticToggle.emit(!syntheticMode)"
          [attr.aria-pressed]="syntheticMode"
        >
          {{ syntheticMode ? 'Viendo SIMULADO (DEV)' : 'Vista previa sintética (DEV)' }}
        </button>
      }
    </div>
  `,
  styles: [`
    .controls-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    .ctrl-select, .ctrl-btn {
      font-family: inherit; font-size: 12.5px; font-weight: 600;
      border: 1px solid var(--border); background: var(--surface); color: var(--ink);
      border-radius: 8px; padding: 6px 10px; min-height: 34px; cursor: pointer;
    }
    .currency-toggle { display: inline-flex; border-radius: 8px; overflow: hidden; border: 1px solid var(--border); }
    .currency-toggle .ctrl-btn { border: 0; border-radius: 0; }
    .ctrl-btn.active { background: var(--brand); color: #fff; }
    .ctrl-btn--sim { background: #ede9fe; color: #5b21b6; border-color: #c4b5fd; }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0,0,0,0); }
  `],
})
export class ControlsBarComponent {
  @Input() period: InfraPeriod = 'today';
  @Input() currency: CurrencyCode = 'USD';
  @Input() darkMode = false;
  @Input() canUseSynthetic = false;
  @Input() syntheticMode = false;

  @Output() periodChange = new EventEmitter<InfraPeriod>();
  @Output() currencyChange = new EventEmitter<CurrencyCode>();
  @Output() toggleDark = new EventEmitter<void>();
  @Output() syntheticToggle = new EventEmitter<boolean>();
}
