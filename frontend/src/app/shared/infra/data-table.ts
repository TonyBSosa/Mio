import { Component, Input } from '@angular/core';

export interface TableColumn {
  key: string;
  label: string;
  mono?: boolean;
}

@Component({
  selector: 'infra-data-table',
  standalone: true,
  template: `
    <div class="infra-table-wrap">
      @if (rows.length > 0) {
        <table class="infra-table">
          <thead>
            <tr>
              @for (col of columns; track col.key) {
                <th>{{ col.label }}</th>
              }
            </tr>
          </thead>
          <tbody>
            @for (row of rows; track $index) {
              <tr>
                @for (col of columns; track col.key) {
                  <td [class.mono]="col.mono">{{ row[col.key] ?? '—' }}</td>
                }
              </tr>
            }
          </tbody>
        </table>
      } @else {
        <div class="infra-table-empty">{{ emptyMessage }}</div>
      }
    </div>
  `,
  styles: [`
    .infra-table-wrap { overflow-x: auto; border: 1px solid var(--border); border-radius: 10px; background: var(--surface); }
    .infra-table { width: 100%; border-collapse: collapse; font-size: 13px; }
    .infra-table th, .infra-table td { padding: 9px 12px; border-bottom: 1px solid var(--border-subtle); text-align: left; }
    .infra-table th { font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; color: var(--muted); background: var(--surface-subtle); font-weight: 700; }
    .mono { font-family: var(--font-mono); font-size: 12px; }
    .infra-table-empty { padding: 24px 14px; text-align: center; font-size: 13px; color: var(--muted); }
  `],
})
export class DataTableComponent {
  @Input() columns: TableColumn[] = [];
  @Input() rows: Array<Record<string, unknown>> = [];
  @Input() emptyMessage = 'Sin registros disponibles en este periodo.';
}
