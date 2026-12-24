import { Component, Input } from '@angular/core';
import { ChartPoint } from '../../models/infra.models';

@Component({
  selector: 'infra-bar-chart',
  standalone: true,
  template: `
    <div class="bar-wrap">
      @if (validPoints.length > 0) {
        <div class="bar-scale"><span>Máx: {{ maxValue }} {{ unit }}</span><span>Mín: 0 {{ unit }}</span></div>
        <svg [attr.viewBox]="'0 0 ' + width + ' ' + height" class="bar-svg" role="img" [attr.aria-label]="ariaLabel">
          @for (bar of bars; track bar.label; let i = $index) {
            <g>
              <rect
                [attr.x]="bar.x" [attr.y]="bar.y"
                [attr.width]="bar.w" [attr.height]="bar.h"
                rx="4" fill="var(--brand)"
                class="bar-rect"
                tabindex="0"
                (mouseenter)="activeIdx = i"
                (focus)="activeIdx = i"
                (mouseleave)="activeIdx = null"
                (blur)="activeIdx = null"
              />
              <text [attr.x]="bar.x + bar.w / 2" [attr.y]="height - 4" text-anchor="middle" font-size="10" fill="var(--muted)" font-family="monospace">
                {{ bar.label }}
              </text>
            </g>
          }
        </svg>
        @if (activeIdx !== null && bars[activeIdx]; as sel) {
          <div class="bar-hint">{{ sel.label }}: <strong>{{ sel.value }} {{ unit }}</strong></div>
        }
      } @else {
        <div class="bar-empty">Sin datos de barras disponibles.</div>
      }
    </div>
  `,
  styles: [`
    .bar-wrap { display: flex; flex-direction: column; gap: 4px; }
    .bar-scale { display: flex; justify-content: space-between; font-size: 11px; color: var(--muted); font-family: var(--font-mono); }
    .bar-svg { width: 100%; height: 140px; display: block; }
    .bar-rect { cursor: pointer; opacity: 0.88; transition: opacity 140ms; }
    .bar-rect:hover, .bar-rect:focus { opacity: 1; }
    .bar-hint { font-size: 11.5px; color: var(--ink); font-family: var(--font-mono); text-align: right; }
    .bar-empty { padding: 28px 12px; text-align: center; font-size: 12.5px; color: var(--muted); background: var(--surface-subtle); border-radius: 8px; }
  `],
})
export class BarChartComponent {
  @Input() points: ChartPoint[] = [];
  @Input() unit = '';
  @Input() ariaLabel = 'Gráfica de barras';

  readonly width = 480;
  readonly height = 140;
  activeIdx: number | null = null;

  get maxValue(): number {
    return Math.max(...this.validPoints.map((p) => p.value), 0);
  }

  get validPoints(): Array<{ label: string; value: number }> {
    return (this.points || []).filter((p): p is { label: string; value: number } => typeof p.value === 'number' && Number.isFinite(p.value));
  }

  get bars() {
    const pts = this.validPoints;
    const max = Math.max(...pts.map((p) => p.value), 1);
    const slotW = this.width / Math.max(1, pts.length);
    const barW = Math.min(36, slotW * 0.6);
    const topPad = 12;
    const bottomPad = 20;
    const usableH = this.height - topPad - bottomPad;
    return pts.map((p, i) => {
      const h = Math.max(2, (p.value / max) * usableH);
      return {
        ...p,
        w: barW,
        h,
        x: i * slotW + (slotW - barW) / 2,
        y: topPad + usableH - h,
      };
    });
  }
}
