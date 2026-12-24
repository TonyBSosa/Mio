import { Component, Input } from '@angular/core';
import { DataProvenance } from '../../models/infra.models';

const LABELS: Record<DataProvenance, string> = {
  REAL: 'REAL',
  PROVEEDOR: 'PROVEEDOR',
  CALCULADO: 'CALCULADO',
  ESTIMADO: 'ESTIMADO',
  SIMULADO: 'SIMULADO',
  MANUAL: 'MANUAL',
  NO_DISPONIBLE: 'NO DISPONIBLE',
};

@Component({
  selector: 'infra-provenance-badge',
  standalone: true,
  template: `
    <span class="prov-badge" [attr.data-type]="type" [attr.title]="'Procedencia: ' + label">
      {{ label }}
    </span>
  `,
  styles: [`
    .prov-badge {
      display: inline-flex;
      align-items: center;
      padding: 2px 7px;
      border-radius: 9999px;
      font-family: var(--font-mono);
      font-size: 10.5px;
      font-weight: 700;
      letter-spacing: 0.02em;
      white-space: nowrap;
      border: 1px solid transparent;
    }
    .prov-badge[data-type='REAL'] { background: var(--success-soft); color: var(--success); }
    .prov-badge[data-type='PROVEEDOR'] { background: #e0f2fe; color: #0369a1; }
    .prov-badge[data-type='CALCULADO'] { background: var(--brand-soft); color: var(--brand); }
    .prov-badge[data-type='ESTIMADO'] { background: var(--warning-soft); color: var(--warning); }
    .prov-badge[data-type='SIMULADO'] { background: #ede9fe; color: #5b21b6; }
    .prov-badge[data-type='MANUAL'] { background: var(--surface-subtle); color: var(--ink-secondary); border-color: var(--border); }
    .prov-badge[data-type='NO_DISPONIBLE'] { background: var(--surface-subtle); color: var(--muted); border-color: var(--border); }
  `],
})
export class ProvenanceBadgeComponent {
  @Input({ required: true }) type: DataProvenance = 'NO_DISPONIBLE';
  get label(): string {
    return LABELS[this.type] || 'NO DISPONIBLE';
  }
}
