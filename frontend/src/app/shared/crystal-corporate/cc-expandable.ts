import { Component, Input } from '@angular/core';
import { CcIconComponent } from './cc-icon';

@Component({
  selector: 'cc-expandable',
  standalone: true,
  imports: [CcIconComponent],
  template: `
    <div class="cc-expand">
      <button
        type="button"
        class="cc-expand__btn"
        [attr.aria-expanded]="expanded"
        (click)="expanded = !expanded"
      >
        <span>{{ expanded ? hideLabel : showLabel }}</span>
        <span class="cc-expand__chevron" [class.is-open]="expanded">
          <cc-icon name="chevron-down" [size]="15" />
        </span>
      </button>
      @if (expanded) {
        <div class="cc-expand__content">
          <ng-content />
        </div>
      }
    </div>
  `,
  styles: [
    `
      .cc-expand__btn {
        min-block-size: 32px !important;
        padding: 4px 10px !important;
        border-radius: 8px !important;
        border: 1px solid var(--cc-border, #e1e8e4) !important;
        background: var(--cc-surface, #fff) !important;
        color: var(--cc-ink-2, #465851) !important;
        font-size: 13px;
        font-weight: 500;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        cursor: pointer;
      }
      .cc-expand__btn:hover {
        border-color: var(--cc-border-strong, #c9d6cf) !important;
        color: var(--cc-ink, #111c18) !important;
      }
      .cc-expand__chevron {
        display: inline-flex;
        transition: transform 160ms ease;
      }
      .cc-expand__chevron.is-open {
        transform: rotate(180deg);
      }
      .cc-expand__content {
        margin-block-start: 12px;
      }
    `,
  ],
})
export class CcExpandableComponent {
  @Input() showLabel = 'Ver desglose';
  @Input() hideLabel = 'Ocultar desglose';
  @Input() expanded = false;
}
