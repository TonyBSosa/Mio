import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ProviderInventoryItem } from '../../../../models/infra.models';
import { InfraService } from '../../../../services/infra.service';
import { CapacityBarComponent } from '../../../../shared/infra/capacity-bar';
import { HelpTipComponent } from '../../../../shared/infra/help-tip';
import { ProvenanceBadgeComponent } from '../../../../shared/infra/provenance-badge';
import { StateViewComponent } from '../../../../shared/infra/state-view';

@Component({
  selector: 'app-infraestructura-panel',
  standalone: true,
  imports: [FormsModule, CapacityBarComponent, HelpTipComponent, ProvenanceBadgeComponent, StateViewComponent],
  templateUrl: './infraestructura-panel.html',
  styleUrls: ['./infraestructura-panel.css'],
})
export class InfraestructuraPanel implements OnInit {
  readonly infra = inject(InfraService);

  readonly selected = signal<ProviderInventoryItem | null>(null);
  readonly saving = signal(false);
  readonly saveError = signal<string | null>(null);
  readonly saveSuccess = signal<string | null>(null);

  // Campos editables de metadatos administrativos
  editPlanName = '';
  editMonthlyPrice: number | null = null;
  editCurrency: 'USD' | 'HNL' = 'USD';
  editVerification: 'verified' | 'reference_only' | 'unverified' = 'verified';
  editNotes = '';
  editReason = '';

  readonly activeProviders = computed(() =>
    (this.infra.providersData()?.providers || []).filter((p) => p.isContractedActive),
  );

  readonly alternativeProviders = computed(() =>
    (this.infra.providersData()?.providers || []).filter((p) => !p.isContractedActive),
  );

  ngOnInit(): void {
    this.infra.loadProviders();
  }

  selectProvider(p: ProviderInventoryItem): void {
    this.selected.set(p);
    this.saveError.set(null);
    this.saveSuccess.set(null);
    this.editPlanName = p.planName;
    this.editMonthlyPrice = p.monthlyPrice;
    this.editCurrency = p.currency;
    this.editVerification = (p.planVerificationStatus as 'verified' | 'reference_only' | 'unverified') || 'reference_only';
    this.editNotes = p.adminNotes || '';
    this.editReason = '';
  }

  saveMetadata(): void {
    const cur = this.selected();
    if (!cur || this.saving()) return;
    this.saving.set(true);
    this.saveError.set(null);
    this.saveSuccess.set(null);

    this.infra
      .updateProvider(cur.providerId, {
        planName: this.editPlanName,
        monthlyPrice: this.editMonthlyPrice,
        currency: this.editCurrency,
        planVerificationStatus: this.editVerification,
        adminNotes: this.editNotes,
        reason: this.editReason || 'Actualización administrativa desde Centro de Control',
      })
      .subscribe({
        next: (updated) => {
          this.saving.set(false);
          this.saveSuccess.set('Metadatos actualizados y auditados.');
          this.selected.set(updated);
          this.infra.loadProviders();
        },
        error: (err) => {
          this.saving.set(false);
          this.saveError.set(err?.error?.mensaje || 'No se pudo actualizar la configuración del proveedor.');
        },
      });
  }
}
