import { Component, ElementRef, HostListener, Input, inject } from '@angular/core';
import { CcIconComponent } from './cc-icon';

@Component({
  selector: 'cc-info-tip',
  standalone: true,
  imports: [CcIconComponent],
  template: `
    <span class="cc-tip">
      <button
        type="button"
        class="cc-tip__trigger"
        [attr.aria-label]="label"
        [attr.aria-expanded]="open"
        (click)="toggle($event)"
      >
        <cc-icon name="info" [size]="15" />
      </button>
      @if (open) {
        <div
          class="cc-tip__panel"
          [class.cc-tip__panel--wide]="wide"
          [class.cc-tip__panel--end]="align === 'end'"
          role="dialog"
          [attr.aria-label]="label"
        >
          @if (title) {
            <strong class="cc-tip__title">{{ title }}</strong>
          }
          <p class="cc-tip__body">{{ text }}</p>
        </div>
      }
    </span>
  `,
  styles: [
    `
      .cc-tip {
        position: relative;
        display: inline-flex;
        align-items: center;
      }
      .cc-tip__trigger {
        inline-size: 24px;
        block-size: 24px;
        min-block-size: 24px !important;
        padding: 0 !important;
        border-radius: 999px !important;
        border: 1px solid transparent !important;
        background: transparent !important;
        color: var(--cc-muted, #64756e);
        display: inline-grid;
        place-items: center;
        cursor: pointer;
      }
      .cc-tip__trigger:hover,
      .cc-tip__trigger:focus-visible {
        background: var(--cc-brand-soft, rgba(12, 75, 55, 0.08)) !important;
        color: var(--cc-brand, #0c4b37);
      }
      .cc-tip__panel {
        position: absolute;
        inset-block-start: calc(100% + 6px);
        inset-inline-start: 0;
        z-index: 45;
        inline-size: min(280px, 78vw);
        padding: 12px 14px;
        border-radius: 12px;
        background: rgba(255, 255, 255, 0.94);
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
        border: 1px solid var(--cc-border-strong, #c9d6cf);
        box-shadow: 0 12px 30px rgba(17, 28, 24, 0.12);
        text-align: start;
      }
      .cc-tip__panel--wide {
        inline-size: min(340px, 84vw);
      }
      .cc-tip__panel--end {
        inset-inline-start: auto;
        inset-inline-end: 0;
      }
      .cc-tip__title {
        display: block;
        font-size: 13px;
        font-weight: 600;
        color: var(--cc-ink, #111c18);
        margin-block-end: 4px;
      }
      .cc-tip__body {
        margin: 0;
        font-size: 12.5px;
        font-weight: 400;
        line-height: 1.45;
        color: var(--cc-ink-2, #465851);
      }
    `,
  ],
})
export class CcInfoTipComponent {
  private readonly host = inject(ElementRef<HTMLElement>);

  @Input() label = 'Ver aclaración';
  @Input() title = '';
  @Input({ required: true }) text!: string;
  @Input() wide = false;
  @Input() align: 'start' | 'end' = 'start';

  open = false;

  toggle(event: Event): void {
    event.stopPropagation();
    this.open = !this.open;
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: Event): void {
    if (this.open && !this.host.nativeElement.contains(event.target as Node)) {
      this.open = false;
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.open = false;
  }
}
