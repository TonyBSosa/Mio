import { Component, EventEmitter, HostListener, Input, Output } from '@angular/core';
import { CcIconComponent } from './cc-icon';

@Component({
  selector: 'cc-drawer',
  standalone: true,
  imports: [CcIconComponent],
  template: `
    @if (open) {
      <div class="cc-drawer-backdrop" (click)="close.emit()">
        <aside
          class="cc-drawer"
          role="dialog"
          aria-modal="true"
          [attr.aria-label]="title"
          (click)="$event.stopPropagation()"
        >
          <header class="cc-drawer__head">
            <div>
              @if (subtitle) {
                <span class="cc-drawer__kicker">{{ subtitle }}</span>
              }
              <h3 class="cc-drawer__title">{{ title }}</h3>
            </div>
            <button type="button" class="cc-drawer__close" aria-label="Cerrar panel" (click)="close.emit()">
              <cc-icon name="close" [size]="18" />
            </button>
          </header>
          <div class="cc-drawer__body">
            <ng-content />
          </div>
        </aside>
      </div>
    }
  `,
  styles: [
    `
      .cc-drawer-backdrop {
        position: fixed;
        inset: 0;
        z-index: 80;
        background: rgba(17, 28, 24, 0.28);
        backdrop-filter: blur(4px);
        display: flex;
        justify-content: flex-end;
      }
      .cc-drawer {
        inline-size: min(440px, 100vw);
        block-size: 100dvh;
        background: rgba(255, 255, 255, 0.96);
        backdrop-filter: blur(18px);
        border-inline-start: 1px solid var(--cc-border, #e1e8e4);
        box-shadow: -12px 0 36px rgba(17, 28, 24, 0.14);
        display: flex;
        flex-direction: column;
      }
      .cc-drawer__head {
        padding: 18px 20px;
        border-block-end: 1px solid var(--cc-border, #e1e8e4);
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 12px;
      }
      .cc-drawer__kicker {
        display: block;
        font-size: 12px;
        font-weight: 500;
        color: var(--cc-muted, #64756e);
      }
      .cc-drawer__title {
        margin: 2px 0 0;
        font-size: 17px;
        font-weight: 600;
        color: var(--cc-ink, #111c18);
      }
      .cc-drawer__close {
        inline-size: 34px;
        block-size: 34px;
        min-block-size: 34px !important;
        padding: 0 !important;
        border-radius: 8px !important;
        border: 1px solid var(--cc-border, #e1e8e4) !important;
        background: #fff !important;
        display: inline-grid;
        place-items: center;
      }
      .cc-drawer__body {
        flex: 1;
        overflow-y: auto;
        padding: 18px 20px;
      }
      @media (max-width: 640px) {
        .cc-drawer-backdrop {
          align-items: flex-end;
        }
        .cc-drawer {
          inline-size: 100vw;
          block-size: auto;
          max-block-size: 86dvh;
          border-inline-start: 0;
          border-block-start: 1px solid var(--cc-border, #e1e8e4);
          border-radius: 18px 18px 0 0;
        }
      }
    `,
  ],
})
export class CcDrawerComponent {
  @Input() open = false;
  @Input() title = '';
  @Input() subtitle = '';
  @Output() close = new EventEmitter<void>();

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.open) this.close.emit();
  }
}
