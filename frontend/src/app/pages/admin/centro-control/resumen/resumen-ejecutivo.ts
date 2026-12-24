import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { InfraService } from '../../../../services/infra.service';
import { HealthPillComponent } from '../../../../shared/infra/health-pill';
import { HelpTipComponent } from '../../../../shared/infra/help-tip';
import { KpiCardComponent } from '../../../../shared/infra/kpi-card';
import { ProvenanceBadgeComponent } from '../../../../shared/infra/provenance-badge';
import { StateViewComponent } from '../../../../shared/infra/state-view';

@Component({
  selector: 'app-resumen-ejecutivo',
  standalone: true,
  imports: [
    RouterLink,
    HealthPillComponent,
    HelpTipComponent,
    KpiCardComponent,
    ProvenanceBadgeComponent,
    StateViewComponent,
  ],
  templateUrl: './resumen-ejecutivo.html',
  styleUrls: ['./resumen-ejecutivo.css'],
})
export class ResumenEjecutivo implements OnInit {
  readonly infra = inject(InfraService);

  ngOnInit(): void {
    this.infra.loadOverview();
    this.infra.loadProviders();
  }
}
