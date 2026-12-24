import { Component, OnInit, inject } from '@angular/core';
import { InfraService } from '../../../../services/infra.service';
import { CapacityBarComponent } from '../../../../shared/infra/capacity-bar';
import { HelpTipComponent } from '../../../../shared/infra/help-tip';
import { ProvenanceBadgeComponent } from '../../../../shared/infra/provenance-badge';
import { StateViewComponent } from '../../../../shared/infra/state-view';

@Component({
  selector: 'app-capacidad-panel',
  standalone: true,
  imports: [CapacityBarComponent, HelpTipComponent, ProvenanceBadgeComponent, StateViewComponent],
  templateUrl: './capacidad-panel.html',
  styleUrls: ['./capacidad-panel.css'],
})
export class CapacidadPanel implements OnInit {
  readonly infra = inject(InfraService);

  ngOnInit(): void {
    this.infra.loadCapacity();
  }
}
