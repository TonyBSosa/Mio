import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  ChartPoint,
  ProfitabilityDashboard,
  ProfitabilityParams,
} from '../../../../models/infra.models';
import { InfraService } from '../../../../services/infra.service';
import { BarChartComponent } from '../../../../shared/infra/bar-chart';
import { HelpTipComponent } from '../../../../shared/infra/help-tip';
import { ProvenanceBadgeComponent } from '../../../../shared/infra/provenance-badge';
import { StateViewComponent } from '../../../../shared/infra/state-view';

@Component({
  selector: 'app-rentabilidad-panel',
  standalone: true,
  imports: [CommonModule, FormsModule, BarChartComponent, HelpTipComponent, ProvenanceBadgeComponent, StateViewComponent],
  templateUrl: './rentabilidad-panel.html',
  styleUrls: ['./rentabilidad-panel.css'],
})
export class RentabilidadPanel implements OnInit {
  readonly infra = inject(InfraService);

  readonly activeTab = signal<'resumen' | 'planes' | 'adquisicion' | 'proyecciones'>('resumen');
  readonly simResult = signal<ProfitabilityDashboard | null>(null);
  readonly simLoading = signal(false);
  readonly actionMessage = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);
  saveName = '';

  params: ProfitabilityParams = {
    monetizationModel: 'hybrid_sub_commission',
    registeredSellers: 100,
    freeSellers: 50,
    payingSellers: 25,
    founderSellers: 25,
    simultaneousRatioPercent: 20,
    avgMonthlyPriceHnl: 199,
    annualSharePercent: 15,
    annualDiscountPercent: 16.67,
    avgMonthlyGmvPerSellerHnl: 4000,
    commissionPercent: 1.5,
    fixedFeePerTxHnl: 0,
    avgTxPerActiveSellerMonth: 20,
    addOnRevenuePerPayingHnl: 0,
    extraordinaryRevenueHnl: 0,
    promoDiscountPercent: 0,
    refundRatePercent: 1,
    salesTaxPercent: 0,
    paymentGatewayFeePercent: 3.5,
    supportMonthlyUsd: 0,
    marketingMonthlyUsd: 25,
    adminAccountingMonthlyUsd: 0,
    contingencyMonthlyUsd: 10,
    ownerHoursPerMonth: 80,
    ownerOpportunityHourlyUsd: 5,
    ownerTargetMonthlyHnl: 20000,
    businessReservePercent: 15,
    founderBenefitMode: 'free_6m',
    founderPostDiscountPercent: 30,
    founderMinMonthlyStreams: 4,
    founderChurnPercent: 6,
    founderHoursPerMonth: 8,
    founderSupportCostPerSellerUsd: 0.5,
    cacUsd: 4,
    freeToPaidConversionPercent: 12,
    monthlyChurnPercent: 6,
    referralRewardRegisteredBuyerHnl: 1,
    referralRewardActiveBuyerHnl: 0,
    referralRewardFirstPurchaseHnl: 0,
    referralRewardSellerHnl: 50,
    referralMonthlyBudgetHnl: 500,
    referralReferredBuyersMonth: 200,
    referralActivationRatePercent: 35,
    referralFirstPurchaseRatePercent: 15,
    referralReferredSellersMonth: 4,
    referralBalanceUsagePercent: 75,
    referralSubsidizedAdsHnl: 200,
    newSellersPerMonth: 12,
    projectionHorizonMonths: 12,
    forceEulerPaid: false,
  };

  readonly view = computed(() => this.simResult() || this.infra.profitabilityData());

  readonly cashFlowPoints = computed<ChartPoint[]>(() => {
    const v = this.view();
    if (!v) return [];
    const rate = this.infra.currency() === 'HNL' ? v.exchangeRateHnl : 1;
    return v.timeline.map((t) => ({
      label: `M${t.month}`,
      value: Math.round(t.netCashFlowUsd * rate * 100) / 100,
    }));
  });

  constructor() {
    effect(() => {
      const loaded = this.infra.profitabilityData();
      if (loaded && !this.simResult()) {
        this.params = { ...loaded.params };
      }
    });
  }

  ngOnInit(): void {
    this.infra.loadProfitability();
  }

  runSimulation(): void {
    this.simLoading.set(true);
    this.actionError.set(null);
    this.infra.simulateProfitability(this.params).subscribe({
      next: (res) => {
        this.simResult.set(res);
        this.simLoading.set(false);
      },
      error: (err) => {
        this.simLoading.set(false);
        this.actionError.set(err?.error?.mensaje || 'No se pudo ejecutar la simulación de rentabilidad.');
      },
    });
  }

  applyPricePreset(priceHnl: number): void {
    this.params = { ...this.params, avgMonthlyPriceHnl: priceHnl };
    this.runSimulation();
  }

  applyOwnerGoal(goalHnl: number): void {
    this.params = { ...this.params, ownerTargetMonthlyHnl: goalHnl };
    this.runSimulation();
  }

  saveScenario(): void {
    const name = this.saveName.trim();
    if (!name) {
      this.actionError.set('Escribe un nombre para guardar el escenario.');
      return;
    }
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.infra.saveProfitabilityScenario({ name, params: this.params }).subscribe({
      next: () => {
        this.saveName = '';
        this.actionMessage.set('Escenario de rentabilidad guardado (solo simulación).');
        this.infra.loadProfitability();
      },
      error: (err) => this.actionError.set(err?.error?.mensaje || 'No se pudo guardar el escenario.'),
    });
  }

  duplicateScenario(id: string): void {
    this.infra.duplicateProfitabilityScenario(id).subscribe({
      next: () => {
        this.actionMessage.set('Escenario duplicado.');
        this.infra.loadProfitability();
      },
      error: (err) => this.actionError.set(err?.error?.mensaje || 'No se pudo duplicar el escenario.'),
    });
  }

  deleteScenario(id: string): void {
    this.infra.deleteProfitabilityScenario(id).subscribe({
      next: () => this.infra.loadProfitability(),
      error: (err) => this.actionError.set(err?.error?.mensaje || 'No se pudo eliminar el escenario.'),
    });
  }

  loadSavedIntoEditor(savedParams: ProfitabilityParams): void {
    this.params = { ...savedParams };
    this.runSimulation();
  }
}
