import { Component, Input } from '@angular/core';
import { MetricValue } from '../../models/infra.models';
import { HelpTipComponent } from './help-tip';

@Component({
  selector: 'infra-kpi-card',
  standalone: true,
  imports: [HelpTipComponent],
  template: `
    <article class="kpi-card" [class.kpi-card--unavailable]="metric.sourceType === 'NO_DISPONIBLE'">
      <div class="kpi-card__top">
        <h4 class="kpi-card__title">{{ label }}</h4>
        <infra-help-tip
          [title]="label"
          [text]="metric.description"
          [formula]="metric.formula"
          [source]="metric.source"
          [sourceType]="metric.sourceType"
          [updatedAt]="metric.updatedAt"
        />
      </div>

      <div class="kpi-card__value">
        @if (formattedValue !== null) {
          <span class="kpi-number">{{ formattedValue }}</span>
          @if (showUnit && metric.unit) {
            <span class="kpi-unit">{{ metric.unit }}</span>
          }
        } @else {
          <span class="kpi-unavailable">{{ metric.displayValue || 'Sin datos' }}</span>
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
    </article>
  `,
  styles: [`
    .kpi-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 18px;
      padding: 16px 18px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 10px;
      position: relative;
      box-shadow: 0 2px 10px rgba(15, 23, 20, 0.035);
      transition: transform 140ms var(--ease-out), box-shadow 140ms var(--ease-out);
    }
    .kpi-card:hover { box-shadow: 0 6px 18px rgba(15, 23, 20, 0.06); }
    .kpi-card--unavailable { background: var(--surface-subtle); }
    .kpi-card__top { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .kpi-card__title { margin: 0; font-size: 13px; font-weight: 600; color: var(--muted); }
    .kpi-card__value { display: flex; align-items: baseline; gap: 6px; min-height: 34px; }
    .kpi-number { font-family: var(--font-mono); font-size: 26px; font-weight: 700; letter-spacing: -0.03em; color: var(--ink); }
    .kpi-unit { font-size: 12.5px; color: var(--muted); font-weight: 500; }
    .kpi-unavailable { font-size: 14px; font-weight: 600; color: var(--muted); }
    .kpi-delta { display: inline-flex; align-items: center; gap: 6px; font-size: 11.5px; font-weight: 600; color: var(--muted); }
    .kpi-delta--up { color: var(--success); }
    .kpi-delta--down { color: var(--danger); }
  `],
})
export class KpiCardComponent {
  @Input({ required: true }) label = '';
  @Input({ required: true }) metric!: MetricValue<number>;
  @Input() customDisplay: string | null = null;
  @Input() showUnit = true;

  get formattedValue(): string | null {
    if (this.customDisplay !== null) return this.customDisplay;
    if (this.metric.sourceType === 'NO_DISPONIBLE' || this.metric.value === null || this.metric.value === undefined) {
      return null;
    }
    return this.metric.displayValue ?? String(this.metric.value);
  }
}
