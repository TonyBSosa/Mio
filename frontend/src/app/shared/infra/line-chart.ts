import { Component, Input } from '@angular/core';
import { ChartPoint } from '../../models/infra.models';

@Component({
  selector: 'infra-line-chart',
  standalone: true,
  template: `
    <div class="chart-wrap">
      @if (validPoints.length >= 2) {
        <svg [attr.viewBox]="'0 0 ' + width + ' ' + height" class="chart-svg" role="img" [attr.aria-label]="ariaLabel">
          @if (threshold !== null && thresholdY !== null) {
            <line
              [attr.x1]="pad" [attr.y1]="thresholdY"
              [attr.x2]="width - pad" [attr.y2]="thresholdY"
              stroke="var(--warning)" stroke-dasharray="4 4" stroke-width="1"
            />
            <text [attr.x]="pad + 4" [attr.y]="thresholdY - 5" fill="var(--warning)" font-size="10" font-family="monospace">
              Umbral: {{ threshold }} {{ unit }}
            </text>
          }
          <polyline
            fill="none"
            stroke="var(--brand)"
            stroke-width="2.25"
            stroke-linecap="round"
            stroke-linejoin="round"
            [attr.points]="polylinePoints"
          />
          @for (pt of plottedPoints; track pt.label; let i = $index) {
            <circle
              [attr.cx]="pt.x" [attr.cy]="pt.y" r="4"
              fill="var(--surface)" stroke="var(--brand)" stroke-width="2"
              class="chart-dot"
              tabindex="0"
              (mouseenter)="activeIdx = i"
              (focus)="activeIdx = i"
              (mouseleave)="activeIdx = null"
              (blur)="activeIdx = null"
            />
          }
        </svg>
        <div class="chart-footer">
          <span>{{ validPoints[0].label }}</span>
          @if (activeIdx !== null && plottedPoints[activeIdx]; as sel) {
            <span class="chart-active">{{ sel.label }}: <strong>{{ sel.value }} {{ unit }}</strong></span>
          }
          <span>{{ validPoints[validPoints.length - 1].label }}</span>
        </div>
      } @else {
        <div class="chart-empty">Sin serie temporal suficiente para graficar.</div>
      }
    </div>
  `,
  styles: [`
    .chart-wrap { display: flex; flex-direction: column; gap: 6px; }
    .chart-svg { width: 100%; height: 140px; display: block; overflow: visible; }
    .chart-dot { cursor: pointer; }
    .chart-footer { display: flex; justify-content: space-between; font-size: 11px; color: var(--muted); font-family: var(--font-mono); }
    .chart-active { color: var(--ink); }
    .chart-empty { padding: 28px 12px; text-align: center; font-size: 12.5px; color: var(--muted); background: var(--surface-subtle); border-radius: 8px; }
  `],
})
export class LineChartComponent {
  @Input() points: ChartPoint[] = [];
  @Input() unit = '';
  @Input() threshold: number | null = null;
  @Input() ariaLabel = 'Gráfica de líneas';

  readonly width = 640;
  readonly height = 140;
  readonly pad = 16;
  activeIdx: number | null = null;

  get validPoints(): Array<{ label: string; value: number }> {
    return (this.points || []).filter((p): p is { label: string; value: number } => typeof p.value === 'number' && Number.isFinite(p.value));
  }

  private get bounds() {
    const vals = this.validPoints.map((p) => p.value);
    if (this.threshold !== null) vals.push(this.threshold);
    const min = Math.min(...vals, 0);
    const max = Math.max(...vals, 1);
    return { min, span: Math.max(1, max - min) };
  }

  get plottedPoints() {
    const pts = this.validPoints;
    const { min, span } = this.bounds;
    const usableW = this.width - this.pad * 2;
    const usableH = this.height - this.pad * 2;
    return pts.map((p, idx) => ({
      ...p,
      x: pts.length === 1 ? this.pad : this.pad + (idx / (pts.length - 1)) * usableW,
      y: this.pad + usableH - ((p.value - min) / span) * usableH,
    }));
  }

  get polylinePoints(): string {
    return this.plottedPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  }

  get thresholdY(): number | null {
    if (this.threshold === null || this.validPoints.length < 2) return null;
    const { min, span } = this.bounds;
    const usableH = this.height - this.pad * 2;
    return this.pad + usableH - ((this.threshold - min) / span) * usableH;
  }
}
