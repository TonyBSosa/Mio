import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ChartPoint, FoundersSlotPlan } from '../../../../models/infra.models';
import { InfraService } from '../../../../services/infra.service';
import { BarChartComponent } from '../../../../shared/infra/bar-chart';
import { HelpTipComponent } from '../../../../shared/infra/help-tip';
import { ProvenanceBadgeComponent } from '../../../../shared/infra/provenance-badge';
import { StateViewComponent } from '../../../../shared/infra/state-view';

@Component({
  selector: 'app-crecimiento-panel',
  standalone: true,
  imports: [CommonModule, FormsModule, BarChartComponent, HelpTipComponent, ProvenanceBadgeComponent, StateViewComponent],
  templateUrl: './crecimiento-panel.html',
  styleUrls: ['./crecimiento-panel.css'],
})
export class CrecimientoPanel implements OnInit {
  readonly infra = inject(InfraService);

  readonly activeTab = signal<'embudo' | 'etapas' | 'fundadores' | 'recomendaciones'>('embudo');
  readonly scenario = signal<'conservative' | 'base' | 'optimistic'>('base');
  readonly horizon = signal<number>(12);
  readonly founderPlanResult = signal<FoundersSlotPlan | null>(null);
  readonly planError = signal<string | null>(null);

  founderForm: Partial<FoundersSlotPlan> = {
    totalPlannedSlots: 100,
    stageEnabledSlots: 25,
    onboardedFounders: 0,
    minMonthlyActivity: 4,
    graceDays: 15,
    maxProgramBudgetUsd: 100,
    benefitMonths: 6,
    monthlyOnboardingRate: 15,
  };

  readonly stageChartPoints = computed<ChartPoint[]>(() => {
    const g = this.infra.growthData();
    if (!g) return [];
    const rate = this.infra.currency() === 'HNL' ? g.exchangeRateHnl : 1;
    return g.stages.map((s) => ({
      label: `${s.registeredSellers}v`,
      value: Math.round(s.projectedMrrUsd * rate * 100) / 100,
    }));
  });

  readonly effectiveFoundersPlan = computed(() => this.founderPlanResult() || this.infra.growthData()?.foundersPlan || null);

  constructor() {
    effect(() => {
      const g = this.infra.growthData();
      if (g?.foundersPlan && !this.founderPlanResult()) {
        this.founderForm = { ...g.foundersPlan };
      }
    });
  }

  ngOnInit(): void {
    this.infra.loadGrowth(this.scenario(), this.horizon());
  }

  reload(): void {
    this.infra.loadGrowth(this.scenario(), this.horizon());
  }

  setScenario(next: 'conservative' | 'base' | 'optimistic'): void {
    this.scenario.set(next);
    this.reload();
  }

  setHorizon(next: number): void {
    this.horizon.set(next);
    this.reload();
  }

  recalculateFounders(): void {
    this.planError.set(null);
    this.infra.planFounderSlots(this.founderForm).subscribe({
      next: (res) => this.founderPlanResult.set(res),
      error: (err) => this.planError.set(err?.error?.mensaje || 'No se pudo calcular el plan de cupos.'),
    });
  }
}
