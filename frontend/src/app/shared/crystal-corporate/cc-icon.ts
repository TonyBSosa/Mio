import { Component, Input } from '@angular/core';

export type CcIconName =
  | 'wallet'
  | 'package'
  | 'live'
  | 'chart'
  | 'filter'
  | 'info'
  | 'chevron-down'
  | 'arrow-right'
  | 'clock'
  | 'check'
  | 'alert'
  | 'close'
  | 'sliders'
  | 'download';

@Component({
  selector: 'cc-icon',
  standalone: true,
  template: `
    <svg
      class="cc-icon"
      [attr.width]="size"
      [attr.height]="size"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.6"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      @switch (name) {
        @case ('wallet') {
          <rect x="3" y="6" width="18" height="13" rx="2.5" />
          <path d="M3 10h18" />
          <circle cx="16.5" cy="14.5" r="1.2" class="cc-icon__accent" fill="currentColor" stroke="none" />
        }
        @case ('package') {
          <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" />
          <path d="M12 12l8-4.5M12 12v9M12 12L4 7.5" class="cc-icon__accent" />
        }
        @case ('live') {
          <circle cx="12" cy="12" r="2.2" class="cc-icon__accent" fill="currentColor" stroke="none" />
          <path d="M8.2 8.2a5.4 5.4 0 0 0 0 7.6M15.8 8.2a5.4 5.4 0 0 1 0 7.6" />
          <path d="M5.4 5.4a9.4 9.4 0 0 0 0 13.2M18.6 5.4a9.4 9.4 0 0 1 0 13.2" />
        }
        @case ('chart') {
          <path d="M4 19h16" />
          <path d="M7 15v-4M12 15V7M17 15v-6" class="cc-icon__accent" />
        }
        @case ('filter') {
          <path d="M4 6h16M7 12h10M10 18h4" />
        }
        @case ('info') {
          <circle cx="12" cy="12" r="9" />
          <path d="M12 16v-4" class="cc-icon__accent" />
          <circle cx="12" cy="8.2" r="0.8" fill="currentColor" stroke="none" class="cc-icon__accent" />
        }
        @case ('chevron-down') {
          <path d="M6 9l6 6 6-6" />
        }
        @case ('arrow-right') {
          <path d="M5 12h14M13 6l6 6-6 6" />
        }
        @case ('clock') {
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" class="cc-icon__accent" />
        }
        @case ('check') {
          <path d="M5 12.5l4.5 4.5L19 7.5" class="cc-icon__accent" />
        }
        @case ('alert') {
          <path d="M12 4L3.5 19h17L12 4z" />
          <path d="M12 10v4" class="cc-icon__accent" />
          <circle cx="12" cy="16.5" r="0.8" fill="currentColor" stroke="none" class="cc-icon__accent" />
        }
        @case ('close') {
          <path d="M6 6l12 12M18 6L6 18" />
        }
        @case ('sliders') {
          <path d="M4 7h16M4 17h16" />
          <circle cx="9" cy="7" r="2" fill="var(--cc-surface, #fff)" class="cc-icon__accent" />
          <circle cx="15" cy="17" r="2" fill="var(--cc-surface, #fff)" class="cc-icon__accent" />
        }
        @case ('download') {
          <path d="M12 4v11M8 11l4 4 4-4M5 19h14" />
        }
      }
    </svg>
  `,
  styles: [
    `
      :host {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        color: var(--cc-muted, #64756e);
        flex-shrink: 0;
      }
      .cc-icon__accent {
        color: var(--cc-accent, #16875c);
      }
    `,
  ],
})
export class CcIconComponent {
  @Input({ required: true }) name!: CcIconName;
  @Input() size = 18;
}
