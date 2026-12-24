import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  ChartPoint,
  CostSimulationParams,
  CostSimulationResult,
  EconomicConfig,
} from '../../../../models/infra.models';
import { InfraService } from '../../../../services/infra.service';
import { BarChartComponent } from '../../../../shared/infra/bar-chart';
import { HelpTipComponent } from '../../../../shared/infra/help-tip';
import { ProvenanceBadgeComponent } from '../../../../shared/infra/provenance-badge';
import { StateViewComponent } from '../../../../shared/infra/state-view';

@Component({
  selector: 'app-costos-panel',
  standalone: true,
  imports: [CommonModule, FormsModule, BarChartComponent, HelpTipComponent, ProvenanceBadgeComponent, StateViewComponent],
  templateUrl: './costos-panel.html',
  styleUrls: ['./costos-panel.css'],
})
export class CostosPanel implements OnInit {
  readonly infra = inject(InfraService);

  readonly activeTab = signal<'resumen' | 'simulador' | 'escalones' | 'historial'>('resumen');
  readonly scenarioProfile = signal<'low' | 'normal' | 'high'>('normal');
  readonly simResult = signal<CostSimulationResult | null>(null);
  readonly simLoading = signal(false);
  readonly actionMessage = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);

  // Parámetros del simulador interactivo
  simParams: CostSimulationParams = {
    registeredSellers: 25,
    activeSellersMonthly: 18,
    simultaneousSellers: 5,
    registeredBuyers: 625,
    activeBuyersMonthly: 270,
    simultaneousBuyers: 40,
    streamsPerSellerMonth: 8,
    hoursPerStream: 2,
    activeDaysPerMonth: 20,
    commentsPerMinute: 20,
    reservationsPerStream: 15,
    productsPerSeller: 50,
    imagesPerProduct: 2,
    avgImageSizeKb: 180,
    receiptsPerMonth: 180,
    emailsPerMonth: 450,
    simultaneousTabsPerSeller: 1,
    adminDashboardHoursMonth: 20,
  };
  saveScenarioName = '';

  // Configuración económica editable
  cfgRateHnl = 27;
  cfgMonthlyBudgetUsd = 0;
  cfgMaxAuthorizedUsd = 50;
  cfgReserveUsd = 0;
  cfgTaxesPct = 0;
  cfgPaymentFeesPct = 0;
  cfgUncertaintyPct = 25;

  // Registro manual en historial económico
  ledgerEntryType: 'manual_invoice' | 'credit_grant' | 'extraordinary_expense' = 'manual_invoice';
  ledgerLabel = '';
  ledgerProviderId = 'general';
  ledgerCostClass: 'fixed_tech' | 'variable_tech' | 'extraordinary' | 'non_tech_operating' = 'fixed_tech';
  ledgerAmount = 0;
  ledgerCurrency: 'USD' | 'HNL' = 'USD';

  readonly scenarioChartPoints = computed<ChartPoint[]>(() => {
    const dash = this.infra.costsData();
    if (!dash) return [];
    const rate = this.infra.currency() === 'HNL' ? dash.exchangeRateHnl : 1;
    return dash.scenarios.map((s) => ({
      label: `${s.registeredSellers}v`,
      value: Math.round(s.netTechMonthlyUsd * rate * 100) / 100,
    }));
  });

  constructor() {
    effect(() => {
      const cfg: EconomicConfig | undefined = this.infra.costsData()?.economicConfig;
      if (cfg) {
        this.cfgRateHnl = cfg.exchangeRateHnl;
        this.cfgMonthlyBudgetUsd = cfg.monthlyBudgetUsd;
        this.cfgMaxAuthorizedUsd = cfg.maxAuthorizedBudgetUsd;
        this.cfgReserveUsd = cfg.contingencyReserveUsd;
        this.cfgTaxesPct = cfg.applicableTaxesPercent;
        this.cfgPaymentFeesPct = cfg.paymentFeesPercent;
        this.cfgUncertaintyPct = cfg.uncertaintyFactorPercent;
      }
    });
  }

  ngOnInit(): void {
    this.infra.loadCosts(this.scenarioProfile());
    this.runSimulation();
  }

  changeProfile(profile: 'low' | 'normal' | 'high'): void {
    this.scenarioProfile.set(profile);
    this.infra.loadCosts(profile);
  }

  runSimulation(): void {
    this.simLoading.set(true);
    this.actionError.set(null);
    this.infra.simulateCosts(this.simParams).subscribe({
      next: (res) => {
        this.simResult.set(res);
        this.simLoading.set(false);
      },
      error: (err) => {
        this.simLoading.set(false);
        this.actionError.set(err?.error?.mensaje || 'No se pudo ejecutar la simulación económica.');
      },
    });
  }

  applyScenarioPreset(sellers: number): void {
    this.simParams = {
      ...this.simParams,
      registeredSellers: sellers,
      activeSellersMonthly: Math.max(1, Math.round(sellers * 0.7)),
      simultaneousSellers: Math.max(1, Math.round(sellers * 0.25)),
      registeredBuyers: sellers * 25,
      activeBuyersMonthly: Math.round(sellers * 10),
      simultaneousBuyers: Math.max(5, Math.round(sellers * 2)),
      receiptsPerMonth: Math.max(20, sellers * 12),
      emailsPerMonth: Math.max(50, sellers * 25),
    };
    this.runSimulation();
  }

  saveCurrentScenario(): void {
    const name = this.saveScenarioName.trim();
    if (!name) {
      this.actionError.set('Escribe un nombre para guardar el escenario.');
      return;
    }
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.infra
      .saveCostScenario({ name, profile: 'custom', params: this.simParams })
      .subscribe({
        next: () => {
          this.saveScenarioName = '';
          this.actionMessage.set('Escenario guardado sin alterar configuraciones reales.');
          this.infra.loadCosts(this.scenarioProfile());
        },
        error: (err) => {
          this.actionError.set(err?.error?.mensaje || 'No se pudo guardar el escenario.');
        },
      });
  }

  removeScenario(id: string): void {
    this.infra.deleteCostScenario(id).subscribe({
      next: () => this.infra.loadCosts(this.scenarioProfile()),
      error: (err) => this.actionError.set(err?.error?.mensaje || 'No se pudo eliminar el escenario.'),
    });
  }

  saveEconomicConfig(): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.infra
      .updateCostsConfig({
        exchangeRateHnl: this.cfgRateHnl,
        monthlyBudgetUsd: this.cfgMonthlyBudgetUsd,
        maxAuthorizedBudgetUsd: this.cfgMaxAuthorizedUsd,
        contingencyReserveUsd: this.cfgReserveUsd,
        applicableTaxesPercent: this.cfgTaxesPct,
        paymentFeesPercent: this.cfgPaymentFeesPct,
        uncertaintyFactorPercent: this.cfgUncertaintyPct,
      })
      .subscribe({
        next: () => {
          this.actionMessage.set('Configuración económica y tipo de cambio guardados.');
          this.infra.loadCosts(this.scenarioProfile());
          this.runSimulation();
        },
        error: (err) => {
          this.actionError.set(err?.error?.mensaje || 'Error al guardar configuración económica.');
        },
      });
  }

  recordLedgerEntry(): void {
    if (!this.ledgerLabel.trim()) {
      this.actionError.set('Describe el movimiento antes de registrarlo.');
      return;
    }
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.infra
      .addLedgerEntry({
        entryType: this.ledgerEntryType,
        label: this.ledgerLabel.trim(),
        providerId: this.ledgerProviderId,
        costClass: this.ledgerCostClass,
        amountOriginal: this.ledgerAmount,
        currencyOriginal: this.ledgerCurrency,
      })
      .subscribe({
        next: () => {
          this.ledgerLabel = '';
          this.ledgerAmount = 0;
          this.actionMessage.set('Movimiento registrado con tipo de cambio histórico bloqueado.');
          this.infra.loadCosts(this.scenarioProfile());
        },
        error: (err) => {
          this.actionError.set(err?.error?.mensaje || 'No se pudo registrar el movimiento.');
        },
      });
  }
}
