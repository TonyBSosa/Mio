import { Component, Input } from '@angular/core';

@Component({
  selector: 'infra-skeleton-widget',
  standalone: true,
  template: `
    <div class="skel-card" [style.min-height.px]="height">
      <div class="skel-line skel-line--sm"></div>
      <div class="skel-line skel-line--lg"></div>
      <div class="skel-line skel-line--md"></div>
    </div>
  `,
  styles: [`
    .skel-card {
      padding: 18px; border-radius: 22px;
      background: var(--cb-crystal, rgba(244, 245, 255, 0.72));
      border: 1px solid var(--cb-crystal-border, rgba(255, 255, 255, 0.7));
      display: flex; flex-direction: column; gap: 12px; justify-content: center;
    }
    .skel-line {
      height: 12px; border-radius: 999px;
      background: linear-gradient(90deg, rgba(182, 201, 240, 0.28) 25%, rgba(255, 255, 255, 0.55) 50%, rgba(182, 201, 240, 0.28) 75%);
      background-size: 200% 100%;
      animation: shimmer 1.6s infinite linear;
    }
    .skel-line--sm { width: 38%; height: 10px; }
    .skel-line--lg { width: 65%; height: 22px; }
    .skel-line--md { width: 52%; }
    @keyframes shimmer {
      0% { background-position: 200% 0; }
      100% { background-position: -200% 0; }
    }
    @media (prefers-reduced-motion: reduce) {
      .skel-line { animation: none; }
    }
  `],
})
export class SkeletonWidgetComponent {
  @Input() height = 110;
}
