import { Component, EventEmitter, HostListener, Input, Output } from '@angular/core';

@Component({
  selector: 'infra-detail-drawer',
  standalone: true,
  template: `
    @if (open) {
      <div class="drawer-backdrop" (click)="closed.emit()" aria-hidden="true"></div>
      <aside
        class="drawer-panel"
        role="dialog"
        aria-modal="true"
        [attr.aria-label]="title"
      >
        <header class="drawer-head">
          <div>
            <h3>{{ title }}</h3>
            @if (subtitle) {
              <p>{{ subtitle }}</p>
            }
          </div>
          <button type="button" class="drawer-close" (click)="closed.emit()" aria-label="Cerrar panel">✕</button>
        </header>
        <div class="drawer-body">
          <ng-content />
        </div>
      </aside>
    }
  `,
  styles: [`
    .drawer-backdrop {
      position: fixed; inset: 0; z-index: 80;
      background: rgba(16, 24, 47, 0.28);
      backdrop-filter: blur(4px);
    }
    .drawer-panel {
      position: fixed; top: 14px; right: 14px; bottom: 14px; z-index: 85;
      width: min(460px, calc(100vw - 28px));
      display: flex; flex-direction: column;
      background: var(--cb-crystal-strong, rgba(255, 255, 255, 0.94));
      backdrop-filter: blur(22px); -webkit-backdrop-filter: blur(22px);
      border: 1px solid var(--cb-crystal-border, rgba(255, 255, 255, 0.8));
      border-radius: 24px;
      box-shadow: 0 24px 60px rgba(16, 24, 47, 0.22);
      overflow: hidden;
      animation: drawerSlide 200ms ease-out;
    }
    @keyframes drawerSlide {
      from { opacity: 0; transform: translateX(18px); }
      to { opacity: 1; transform: translateX(0); }
    }
    .drawer-head {
      display: flex; justify-content: space-between; align-items: flex-start; gap: 12px;
      padding: 18px 20px 14px;
      border-bottom: 1px solid var(--border-subtle, rgba(16, 24, 47, 0.08));
    }
    .drawer-head h3 { margin: 0; font-size: 17px; font-weight: 700; color: var(--cb-ink, #10182f); }
    .drawer-head p { margin: 3px 0 0; font-size: 12px; color: var(--cb-ink-2, #64708a); }
    .drawer-close {
      width: 32px; height: 32px; border-radius: 10px; border: 1px solid var(--border);
      background: var(--surface-subtle); color: var(--cb-ink, #10182f);
      cursor: pointer; display: grid; place-items: center; font-size: 14px;
    }
    .drawer-body { padding: 18px 20px; overflow-y: auto; flex: 1; display: flex; flex-direction: column; gap: 16px; }
  `],
})
export class DetailDrawerComponent {
  @Input() open = false;
  @Input() title = '';
  @Input() subtitle = '';
  @Output() closed = new EventEmitter<void>();

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.open) this.closed.emit();
  }
}
