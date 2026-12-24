import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IncidentState, InfraIncidentItem } from '../../../../models/infra.models';
import { InfraService } from '../../../../services/infra.service';
import { HelpTipComponent } from '../../../../shared/infra/help-tip';
import { StateViewComponent } from '../../../../shared/infra/state-view';

@Component({
  selector: 'app-incidencias-panel',
  standalone: true,
  imports: [CommonModule, FormsModule, HelpTipComponent, StateViewComponent],
  templateUrl: './incidencias-panel.html',
  styleUrls: ['./incidencias-panel.css'],
})
export class IncidenciasPanel implements OnInit {
  readonly infra = inject(InfraService);
  readonly selected = signal<InfraIncidentItem | null>(null);
  readonly message = signal<string | null>(null);

  filterState = '';
  filterCategory = '';

  severityLabel(sev: string): string {
    const map: Record<string, string> = { critical: 'Crítica', high: 'Alta', warning: 'Advertencia', info: 'Informativa' };
    return map[sev] || sev;
  }

  stateLabel(st: string): string {
    const map: Record<string, string> = { open: 'Abierto', acknowledged: 'Reconocido', investigating: 'En investigación', resolved: 'Resuelto' };
    return map[st] || st;
  }

  ngOnInit(): void {
    this.infra.loadAlerts();
  }

  applyFilters(): void {
    this.infra.loadAlerts({ state: this.filterState, category: this.filterCategory });
  }

  changeState(inc: InfraIncidentItem, nextState: IncidentState): void {
    this.infra.updateIncidentState(inc.id, nextState).subscribe({
      next: (updated) => {
        this.message.set(`Incidente ${inc.id} actualizado a ${nextState}.`);
        if (this.selected()?.id === inc.id) this.selected.set(updated);
        this.applyFilters();
      },
    });
  }
}
