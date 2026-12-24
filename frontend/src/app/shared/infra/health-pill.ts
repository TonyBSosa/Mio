import { Component, Input } from '@angular/core';
import { HealthStatus } from '../../models/infra.models';

const STATUS_LABELS: Record<HealthStatus, string> = {
  healthy: 'Operativo',
  degraded: 'Degradado',
  critical: 'Crítico',
  unknown: 'Sin medición',
};

@Component({
  selector: 'infra-health-pill',
  standalone: true,
  template: `
    <span class="health-pill" [attr.data-health]="status">
      <span class="health-pill__dot" aria-hidden="true"></span>
      <span>{{ label }}</span>
    </span>
  `,
  styles: [`
    .health-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 3px 9px;
      border-radius: 9999px;
      font-size: 12px;
      font-weight: 600;
      border: 1px solid var(--border);
      background: var(--surface-subtle);
      color: var(--muted);
      white-space: nowrap;
    }
    .health-pill__dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: currentColor;
      flex-shrink: 0;
    }
    .health-pill[data-health='healthy'] { background: var(--success-soft); color: var(--success); border-color: var(--success-border); }
    .health-pill[data-health='degraded'] { background: var(--warning-soft); color: var(--warning); border-color: var(--warning-border); }
    .health-pill[data-health='critical'] { background: var(--danger-soft); color: var(--danger); border-color: var(--danger-border); }
  `],
})
export class HealthPillComponent {
  @Input({ required: true }) status: HealthStatus = 'unknown';
  get label(): string {
    return STATUS_LABELS[this.status] || 'Sin medición';
  }
}
