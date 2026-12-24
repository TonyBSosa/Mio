import { Component, Input } from '@angular/core';
import { MetricValue } from '../../models/infra.models';
import { ProvenanceBadgeComponent } from './provenance-badge';

@Component({
  selector: 'infra-kpi-card',
  standalone: true,
  imports: [ProvenanceBadgeComponent],
  template: `
    <article class="kpi-card" [class.kpi-card--unavailable]="metric.sourceType === 'NO_DISPONIBLE'">
      <div class="kpi-card__top">
        <div class="kpi-card__title-wrap">
          <h4 class="kpi-card__title">{{ label }}</h4>
          <button
            type="button"
            class="kpi-info-btn"
            [attr.aria-label]="'Detalles de ' + label"
            (click)="showDetails = !showDetails"
          >
            i
          </button>
        </div>
        <infra-provenance-badge [type]="metric.sourceType" />
      </div>

      <div class="kpi-card__value">
        @if (formattedValue !== null) {
          <span class="kpi-number">{{ formattedValue }}</span>
          @if (showUnit && metric.unit) {
            <span class="kpi-unit">{{ metric.unit }}</span>
          }
        } @else {
          <span class="kpi-unavailable">{{ metric.displayValue || 'No disponible' }}</span>
        }
      </div>

      @if (metric.deltaPercent !== undefined && metric.deltaPercent !== null) {
        <div class="kpi-delta" [class.kpi-delta--up]="metric.deltaPercent > 0" [class.kpi-delta--down]="metric.deltaPercent < 0">
          <span>{{ metric.deltaPercent > 0 ? '+' : '' }}{{ metric.deltaPercent }}%</span>
          @if (metric.previousPeriodLabel) {
            <small>{{ metric.previousPeriodLabel }}</small>
          }
        </div>
      }

      <div class="kpi-card__meta">
        <span class="kpi-source" [title]="metric.source">{{ metric.source }}</span>
        <span>{{ updatedAtLabel }}</span>
      </div>

      @if (showDetails) {
        <div class="kpi-tooltip" role="region" [attr.aria-label]="'Explicación de ' + label">
          <p><strong>Qué significa:</strong> {{ metric.description }}</p>
          @if (metric.formula) {
            <p><strong>Cálculo:</strong> <code>{{ metric.formula }}</code></p>
          }
          <p><strong>Procedencia:</strong> {{ metric.source }} ({{ metric.sourceType }}) · Confianza: {{ metric.confidence }}</p>
          <p><strong>Periodo:</strong> {{ metric.period }} · <strong>Actualizado:</strong> {{ metric.updatedAt || 'Pendiente' }}</p>
        </div>
      }
    </article>
  `,
  styles: [`
    .kpi-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 13px 15px;
      display: flex;
      flex-direction: column;
      gap: 6px;
      position: relative;
      transition: border-color var(--duration-fast) var(--ease-out);
    }
    .kpi-card:hover { border-color: var(--border-strong); }
    .kpi-card--unavailable { background: var(--surface-subtle); }
    .kpi-card__top { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; }
    .kpi-card__title-wrap { display: flex; align-items: center; gap: 6px; min-width: 0; }
    .kpi-card__title { margin: 0; font-size: 12.5px; font-weight: 600; color: var(--muted); }
    .kpi-info-btn {
      width: 18px; height: 18px; min-width: 18px; min-height: 18px; line-height: 1;
      border-radius: 50%; border: 1px solid var(--border-strong);
      background: var(--surface-subtle); color: var(--ink-secondary); font-size: 10.5px;
      font-weight: 700; cursor: pointer; display: inline-grid; place-items: center; padding: 0; flex-shrink: 0;
    }
    .kpi-card__value { display: flex; align-items: baseline; gap: 6px; min-height: 30px; }
    .kpi-number { font-family: var(--font-mono); font-size: 21px; font-weight: 700; letter-spacing: -0.02em; color: var(--ink); }
    .kpi-unit { font-size: 12px; color: var(--muted); font-weight: 500; }
    .kpi-unavailable { font-size: 13.5px; font-weight: 600; color: var(--muted); }
    .kpi-delta { display: flex; align-items: center; gap: 6px; font-size: 11.5px; font-weight: 600; color: var(--muted); }
    .kpi-delta--up { color: var(--success); }
    .kpi-delta--down { color: var(--danger); }
    .kpi-card__meta {
      display: flex; justify-content: space-between; gap: 8px; font-size: 11px; color: var(--muted);
      border-top: 1px solid var(--border-subtle); padding-top: 6px; margin-top: 2px;
    }
    .kpi-card__meta span:last-child { white-space: nowrap; flex-shrink: 0; }
    .kpi-source { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .kpi-tooltip {
      margin-top: 4px; padding: 9px 10px; border-radius: 8px; background: var(--surface-subtle);
      border: 1px solid var(--border); font-size: 11.5px; color: var(--ink-secondary); display: flex; flex-direction: column; gap: 4px;
    }
    .kpi-tooltip p { margin: 0; }
  `],
})
export class KpiCardComponent {
  @Input({ required: true }) label = '';
  @Input({ required: true }) metric!: MetricValue<number>;
  @Input() customDisplay: string | null = null;
  @Input() showUnit = true;
  showDetails = false;

  get updatedAtLabel(): string {
    if (!this.metric.updatedAt) return 'Sin registro';
    return this.metric.updatedAt.slice(11, 16) + ' UTC';
  }

  get formattedValue(): string | null {
    if (this.customDisplay !== null) return this.customDisplay;
    if (this.metric.sourceType === 'NO_DISPONIBLE' || this.metric.value === null || this.metric.value === undefined) {
      return null;
    }
    return this.metric.displayValue ?? String(this.metric.value);
  }
}
