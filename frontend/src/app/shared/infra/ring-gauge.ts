import { Component, Input } from '@angular/core';

@Component({
  selector: 'infra-ring-gauge',
  standalone: true,
  template: `
    <div class="ring-row">
      <div class="ring-box" aria-hidden="true">
        <svg viewBox="0 0 44 44" class="ring-svg">
          <circle class="ring-track" cx="22" cy="22" r="17" />
          <circle
            class="ring-fill"
            cx="22"
            cy="22"
            r="17"
            [style.stroke]="accent"
            [style.stroke-dasharray]="circumference"
            [style.stroke-dashoffset]="dashOffset"
          />
        </svg>
        <span class="ring-icon" [style.color]="accent">
          <ng-content select="[icon]" />
        </span>
      </div>
      <div class="ring-info">
        <span class="ring-label">{{ label }}</span>
        @if (subLabel) {
          <small class="ring-sub">{{ subLabel }}</small>
        }
      </div>
      <strong class="ring-val mono">{{ displayValue }}</strong>
    </div>
  `,
  styles: [`
    .ring-row {
      display: grid; grid-template-columns: 44px 1fr auto; align-items: center; gap: 12px;
      padding: 8px 10px; border-radius: 14px;
      background: rgba(255, 255, 255, 0.5);
      border: 1px solid rgba(255, 255, 255, 0.7);
    }
    :host-context([data-theme='dark']) .ring-row {
      background: rgba(255, 255, 255, 0.04);
      border-color: rgba(255, 255, 255, 0.09);
    }
    .ring-box { position: relative; width: 44px; height: 44px; display: grid; place-items: center; }
    .ring-svg { width: 44px; height: 44px; transform: rotate(-90deg); }
    .ring-track { fill: none; stroke: rgba(100, 112, 138, 0.16); stroke-width: 4.5; }
    .ring-fill {
      fill: none; stroke-width: 4.5; stroke-linecap: round;
      transition: stroke-dashoffset 240ms ease;
    }
    .ring-icon { position: absolute; display: grid; place-items: center; width: 18px; height: 18px; }
    .ring-info { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
    .ring-label { font-size: 13px; font-weight: 600; color: var(--cb-ink, #10182f); }
    .ring-sub { font-size: 11px; color: var(--cb-ink-2, #64708a); }
    .ring-val { font-size: 14px; font-weight: 700; color: var(--cb-ink, #10182f); font-variant-numeric: tabular-nums; }
    .mono { font-family: var(--font-mono); }
  `],
})
export class RingGaugeComponent {
  @Input({ required: true }) label = '';
  @Input() subLabel = '';
  @Input() percent: number | null = null;
  @Input() displayValue = '—';
  @Input() accent = '#8174ef';

  readonly circumference = 2 * Math.PI * 17;

  get dashOffset(): number {
    if (this.percent === null || Number.isNaN(this.percent)) return this.circumference;
    const clamped = Math.max(0, Math.min(100, this.percent));
    return this.circumference * (1 - clamped / 100);
  }
}
