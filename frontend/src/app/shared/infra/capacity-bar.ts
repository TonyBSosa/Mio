import { Component, Input } from '@angular/core';

@Component({
  selector: 'infra-capacity-bar',
  standalone: true,
  template: `
    <div class="cap-bar">
      <div class="cap-bar__head">
        <span class="cap-bar__label">{{ label }}</span>
        <span class="cap-bar__val">
          @if (percent !== null) {
            {{ current }} / {{ max }} {{ unit }} ({{ percent }}%)
          } @else {
            Sin medición
          }
        </span>
      </div>
      <div class="cap-bar__track" role="progressbar" [attr.aria-valuenow]="percent ?? 0" aria-valuemin="0" aria-valuemax="100">
        @if (percent !== null) {
          <div class="cap-bar__fill" [style.width.%]="clampedPercent" [attr.data-level]="level"></div>
        }
      </div>
    </div>
  `,
  styles: [`
    .cap-bar { display: flex; flex-direction: column; gap: 5px; }
    .cap-bar__head { display: flex; justify-content: space-between; font-size: 12px; gap: 8px; }
    .cap-bar__label { font-weight: 600; color: var(--ink-secondary); }
    .cap-bar__val { font-family: var(--font-mono); color: var(--muted); font-size: 11.5px; }
    .cap-bar__track { height: 8px; border-radius: 9999px; background: var(--surface-subtle); border: 1px solid var(--border-subtle); overflow: hidden; }
    .cap-bar__fill { height: 100%; border-radius: 9999px; background: var(--brand); transition: width 200ms var(--ease-out); }
    .cap-bar__fill[data-level='warn'] { background: var(--warning); }
    .cap-bar__fill[data-level='critical'] { background: var(--danger); }
  `],
})
export class CapacityBarComponent {
  @Input({ required: true }) label = '';
  @Input() current: number | null = null;
  @Input() max: number | null = null;
  @Input() unit = '';

  get percent(): number | null {
    if (this.current === null || this.max === null || this.max <= 0) return null;
    return Math.round((this.current / this.max) * 100);
  }
  get clampedPercent(): number {
    return Math.min(100, Math.max(0, this.percent ?? 0));
  }
  get level(): 'ok' | 'warn' | 'critical' {
    const p = this.percent ?? 0;
    if (p >= 90) return 'critical';
    if (p >= 80) return 'warn';
    return 'ok';
  }
}
