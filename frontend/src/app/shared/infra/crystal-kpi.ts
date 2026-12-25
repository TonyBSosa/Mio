import { Component, Input } from '@angular/core';
import { HelpTipComponent } from './help-tip';

export type CrystalTone = 'blue' | 'coral' | 'lavender' | 'ice';

@Component({
  selector: 'infra-crystal-kpi',
  standalone: true,
  imports: [HelpTipComponent],
  template: `
    <article class="ckpi" [attr.data-tone]="tone">
      <div class="ckpi__icon" [attr.data-tone]="tone" aria-hidden="true">
        <ng-content select="[icon]" />
      </div>

      <div class="ckpi__head">
        <span class="ckpi__label">{{ label }}</span>
        @if (helpText) {
          <infra-help-tip
            [title]="label"
            [text]="helpText"
            [source]="source"
          />
        }
      </div>

      <div class="ckpi__bottom">
        <strong class="ckpi__value">{{ value }}</strong>
        @if (statusLabel) {
          <span class="ckpi__pill" [attr.data-kind]="statusKind">
            <span class="ckpi__dot"></span>
            {{ statusLabel }}
          </span>
        }
      </div>
    </article>
  `,
  styles: [`
    .ckpi {
      position: relative;
      display: flex; flex-direction: column; gap: 10px;
      padding: 16px 18px; border-radius: 22px;
      border: 1px solid var(--cb-crystal-border, rgba(255,255,255,0.75));
      backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px);
      box-shadow: var(--cb-crystal-shadow, 0 10px 26px rgba(27,37,72,0.07));
      transition: transform 200ms ease, box-shadow 200ms ease;
    }
    .ckpi:hover {
      transform: translateY(-2px);
      box-shadow: var(--cb-crystal-shadow-hover, 0 14px 32px rgba(27,37,72,0.11));
    }
    .ckpi:focus-within,
    .ckpi:has(.help-bubble) {
      z-index: 40;
    }
    .ckpi[data-tone='blue'] {
      background: linear-gradient(145deg, rgba(255,255,255,0.88) 0%, rgba(182,201,240,0.48) 100%);
    }
    .ckpi[data-tone='coral'] {
      background: linear-gradient(145deg, rgba(255,255,255,0.88) 0%, rgba(255,154,148,0.34) 100%);
    }
    .ckpi[data-tone='lavender'] {
      background: linear-gradient(145deg, rgba(255,255,255,0.88) 0%, rgba(197,189,245,0.48) 100%);
    }
    .ckpi[data-tone='ice'] {
      background: linear-gradient(145deg, rgba(255,255,255,0.9) 0%, rgba(207,226,255,0.5) 100%);
    }
    :host-context([data-theme='dark']) .ckpi[data-tone='blue'] {
      background: linear-gradient(145deg, rgba(28,39,76,0.86) 0%, rgba(83,105,178,0.28) 100%);
    }
    :host-context([data-theme='dark']) .ckpi[data-tone='coral'] {
      background: linear-gradient(145deg, rgba(28,39,76,0.86) 0%, rgba(255,154,148,0.2) 100%);
    }
    :host-context([data-theme='dark']) .ckpi[data-tone='lavender'] {
      background: linear-gradient(145deg, rgba(28,39,76,0.86) 0%, rgba(129,116,239,0.26) 100%);
    }
    :host-context([data-theme='dark']) .ckpi[data-tone='ice'] {
      background: linear-gradient(145deg, rgba(28,39,76,0.86) 0%, rgba(182,201,240,0.22) 100%);
    }

    .ckpi__icon {
      width: 34px; height: 34px; border-radius: 11px;
      display: inline-grid; place-items: center;
      color: #fff; box-shadow: 0 4px 12px rgba(27, 37, 72, 0.16);
    }
    .ckpi__icon[data-tone='blue'] { background: linear-gradient(135deg, #6b8ae6, #5369b2); }
    .ckpi__icon[data-tone='coral'] { background: linear-gradient(135deg, #ff9a94, #f4736c); }
    .ckpi__icon[data-tone='lavender'] { background: linear-gradient(135deg, #9d91f5, #8174ef); }
    .ckpi__icon[data-tone='ice'] { background: linear-gradient(135deg, #8ab0eb, #698dd4); }

    .ckpi__head { display: flex; align-items: center; gap: 6px; }
    .ckpi__label { font-size: 13px; font-weight: 600; color: var(--cb-ink, #10182f); }
    .ckpi__bottom { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; margin-top: auto; }
    .ckpi__value { font-size: 28px; font-weight: 700; line-height: 1.05; color: var(--cb-ink, #10182f); letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }

    .ckpi__pill {
      display: inline-flex; align-items: center; gap: 5px;
      padding: 4px 10px; border-radius: 999px; font-size: 11.5px; font-weight: 600;
      background: rgba(255,255,255,0.72); color: var(--cb-ink-2, #64708a);
      border: 1px solid rgba(255,255,255,0.8);
    }
    :host-context([data-theme='dark']) .ckpi__pill {
      background: rgba(255,255,255,0.08); border-color: rgba(255,255,255,0.12);
    }
    .ckpi__dot { width: 6px; height: 6px; border-radius: 50%; background: var(--cb-ink-2, #64708a); }
    .ckpi__pill[data-kind='ok'] .ckpi__dot { background: var(--cb-success, #25b982); }
    .ckpi__pill[data-kind='warn'] .ckpi__dot { background: #f59e0b; }
    .ckpi__pill[data-kind='alert'] .ckpi__dot { background: var(--cb-coral, #ff9a94); }
    .ckpi__pill[data-kind='violet'] .ckpi__dot { background: var(--cb-violet, #8174ef); }
  `],
})
export class CrystalKpiComponent {
  @Input({ required: true }) label = '';
  @Input({ required: true }) value = '—';
  @Input() tone: CrystalTone = 'blue';
  @Input() statusLabel = '';
  @Input() statusKind: 'ok' | 'warn' | 'alert' | 'violet' | 'neutral' = 'neutral';
  @Input() helpText = '';
  @Input() source?: string;
}
