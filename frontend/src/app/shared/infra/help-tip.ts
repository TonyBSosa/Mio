import { Component, ElementRef, HostListener, Input, inject, signal } from '@angular/core';
import { DataProvenance } from '../../models/infra.models';
import { ProvenanceBadgeComponent } from './provenance-badge';

@Component({
  selector: 'infra-help-tip',
  standalone: true,
  imports: [ProvenanceBadgeComponent],
  template: `
    <span class="help-wrap">
      <button
        type="button"
        class="help-btn"
        [attr.aria-expanded]="open()"
        [attr.aria-label]="'Ayuda: ' + title"
        (click)="toggle($event)"
      >
        ?
      </button>

      @if (open()) {
        <div class="help-bubble" role="dialog" [attr.aria-label]="title" (click)="$event.stopPropagation()">
          <div class="help-bubble__head">
            <strong>{{ title }}</strong>
            <button type="button" class="help-close" (click)="open.set(false)" aria-label="Cerrar ayuda">×</button>
          </div>
          <p class="help-bubble__text">{{ text }}</p>
          @if (formula) {
            <p class="help-bubble__meta"><span>Cálculo:</span> <code>{{ formula }}</code></p>
          }
          @if (source || sourceType || updatedAt) {
            <div class="help-bubble__foot">
              @if (sourceType) {
                <infra-provenance-badge [type]="sourceType" />
              }
              @if (source) {
                <span class="help-source">{{ source }}</span>
              }
              @if (updatedAt) {
                <span class="help-time">{{ updatedAt.slice(11, 16) }} UTC</span>
              }
            </div>
          }
        </div>
      }
    </span>
  `,
  styles: [`
    .help-wrap { position: relative; display: inline-flex; align-items: center; }
    .help-btn {
      width: 18px; height: 18px; min-width: 18px; min-height: 18px; padding: 0;
      border-radius: 50%; border: 1px solid var(--border-strong);
      background: var(--surface-subtle); color: var(--muted);
      font-size: 11px; font-weight: 700; line-height: 1; cursor: pointer;
      display: inline-grid; place-items: center;
      transition: border-color 140ms, color 140ms, background-color 140ms;
    }
    .help-btn:hover, .help-btn[aria-expanded='true'] {
      border-color: var(--brand); color: var(--brand); background: var(--surface);
    }
    .help-bubble {
      position: absolute; top: calc(100% + 8px); left: 0; z-index: 60;
      width: 260px; max-width: 82vw; padding: 12px 14px; border-radius: 14px;
      background: var(--surface); color: var(--ink);
      border: 1px solid var(--border);
      box-shadow: 0 12px 32px rgba(15, 23, 20, 0.14);
      display: flex; flex-direction: column; gap: 8px;
      text-align: left; font-weight: 400;
    }
    .help-bubble__head { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 12.5px; }
    .help-close {
      border: none; background: transparent; color: var(--muted); font-size: 16px;
      line-height: 1; cursor: pointer; padding: 0 2px;
    }
    .help-bubble__text { margin: 0; font-size: 12px; line-height: 1.45; color: var(--ink-secondary); }
    .help-bubble__meta { margin: 0; font-size: 11px; color: var(--muted); }
    .help-bubble__meta code { font-family: var(--font-mono); font-size: 10.5px; }
    .help-bubble__foot {
      display: flex; flex-wrap: wrap; align-items: center; gap: 6px;
      padding-top: 6px; border-top: 1px solid var(--border-subtle);
      font-size: 10.5px; color: var(--muted);
    }
    .help-source { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 140px; }
    .help-time { margin-left: auto; font-family: var(--font-mono); }
  `],
})
export class HelpTipComponent {
  private readonly host = inject(ElementRef<HTMLElement>);

  @Input() title = 'Detalle';
  @Input() text = '';
  @Input() formula?: string;
  @Input() source?: string;
  @Input() sourceType?: DataProvenance;
  @Input() updatedAt?: string | null;

  readonly open = signal(false);

  toggle(ev: Event): void {
    ev.stopPropagation();
    this.open.update((v) => !v);
  }

  @HostListener('document:click', ['$event'])
  onDocClick(ev: Event): void {
    if (this.open() && !this.host.nativeElement.contains(ev.target as Node)) {
      this.open.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  onEsc(): void {
    if (this.open()) this.open.set(false);
  }
}
