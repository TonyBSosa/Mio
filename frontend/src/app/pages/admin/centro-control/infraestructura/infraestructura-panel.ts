import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ProviderInventoryItem } from '../../../../models/infra.models';
import { InfraService } from '../../../../services/infra.service';
import { CrystalKpiComponent } from '../../../../shared/infra/crystal-kpi';
import { DetailDrawerComponent } from '../../../../shared/infra/detail-drawer';
import { HelpTipComponent } from '../../../../shared/infra/help-tip';
import { ProviderLogoComponent } from '../../../../shared/infra/provider-logo';
import { RingGaugeComponent } from '../../../../shared/infra/ring-gauge';
import { SkeletonWidgetComponent } from '../../../../shared/infra/skeleton-widget';
import { StateViewComponent } from '../../../../shared/infra/state-view';

export interface ResourceChartPoint {
  label: string;
  value: number;
  display: string;
  x: number;
  y: number;
}

@Component({
  selector: 'app-infraestructura-panel',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    CrystalKpiComponent,
    DetailDrawerComponent,
    HelpTipComponent,
    ProviderLogoComponent,
    RingGaugeComponent,
    SkeletonWidgetComponent,
    StateViewComponent,
  ],
  templateUrl: './infraestructura-panel.html',
  styleUrls: ['./infraestructura-panel.css'],
})
export class InfraestructuraPanel implements OnInit {
  readonly infra = inject(InfraService);

  readonly selected = signal<ProviderInventoryItem | null>(null);
  readonly showAllServices = signal(false);
  readonly chartMetric = signal<'ram' | 'cpu'>('ram');
  readonly hoveredPoint = signal<ResourceChartPoint | null>(null);

  readonly saving = signal(false);
  readonly saveError = signal<string | null>(null);
  readonly saveSuccess = signal<string | null>(null);

  editPlanName = '';
  editMonthlyPrice: number | null = null;
  editCurrency: 'USD' | 'HNL' = 'USD';
  editVerification: 'verified' | 'reference_only' | 'unverified' = 'verified';
  editNotes = '';
  editReason = '';

  readonly activeProviders = computed(() =>
    (this.infra.providersData()?.providers || []).filter((p) => p.isContractedActive),
  );

  readonly primaryProviders = computed(() =>
    this.showAllServices() ? this.activeProviders() : this.activeProviders().slice(0, 5),
  );

  readonly remainingProvidersCount = computed(() =>
    Math.max(0, this.activeProviders().length - 5),
  );

  readonly alternativeProviders = computed(() =>
    (this.infra.providersData()?.providers || []).filter((p) => !p.isContractedActive),
  );

  readonly activeAlerts = computed(() =>
    (this.infra.alertsData()?.incidents || []).filter((a) => a.state !== 'resolved'),
  );

  readonly activeAlertsCount = computed(() => {
    const summaryCount = this.infra.alertsData()?.summary?.activeCount;
    if (typeof summaryCount === 'number') return summaryCount;
    return this.infra.providersData()?.summary?.withIncidentsCount ?? 0;
  });

  readonly cpuPercent = computed<number | null>(() => {
    const liveCpu = this.infra.liveData()?.runtime?.nodeProcess?.latest?.cpuPercent;
    if (typeof liveCpu === 'number') return Number(liveCpu.toFixed(1));
    const render = this.activeProviders().find((p) => p.providerId === 'render');
    const cpuRes = render?.resources.find((r) => r.resourceId.includes('cpu'));
    return typeof cpuRes?.consumed === 'number' ? Number(cpuRes.consumed.toFixed(1)) : null;
  });

  readonly ramUsage = computed(() => {
    const liveRss = this.infra.liveData()?.runtime?.nodeProcess?.latest?.rssMb;
    const render = this.activeProviders().find((p) => p.providerId === 'render');
    const ramRes = render?.resources.find((r) => r.resourceId.includes('ram'));
    const used = typeof liveRss === 'number' ? liveRss : (ramRes?.quota?.consumed ?? null);
    const limit = ramRes?.quota?.limit ?? 512;
    const pct = used !== null && limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : null;
    return { used, limit, pct };
  });

  readonly storageUsage = computed(() => {
    const mb = this.infra.providersData()?.details?.mongoBreakdown;
    const atlas = this.activeProviders().find((p) => p.providerId.includes('mongo'));
    const storageRes = atlas?.resources.find((r) => r.quota?.limit !== null);
    const used = storageRes?.quota?.consumed ?? (mb ? Number((mb.commercialMb + mb.adminMb + mb.telemetryMb).toFixed(2)) : null);
    const limit = storageRes?.quota?.limit ?? 512;
    const pct = used !== null && limit > 0 ? Number(((used / limit) * 100).toFixed(1)) : null;
    return { used, limit, pct };
  });

  readonly chartData = computed(() => {
    const series = this.infra.liveData()?.runtime?.series || [];
    const metric = this.chartMetric();
    const w = 520;
    const h = 150;
    const padX = 18;
    const padY = 18;

    const raw = series.slice(-18).map((pt) => {
      const val = metric === 'ram' ? Number(pt.rssMb || 0) : Number(pt.cpuPercent || 0);
      const pct = metric === 'ram' ? Math.min(100, (val / 512) * 100) : Math.min(100, val);
      return {
        label: pt.timestamp ? pt.timestamp.slice(11, 16) : '',
        value: pct,
        display: metric === 'ram' ? `${val.toFixed(1)} MB` : `${val.toFixed(1)}%`,
      };
    });

    if (raw.length === 0) {
      return { points: [] as ResourceChartPoint[], linePath: '', areaPath: '', hasSeries: false };
    }

    const maxVal = Math.max(25, ...raw.map((r) => r.value));
    const stepX = raw.length > 1 ? (w - padX * 2) / (raw.length - 1) : 0;

    const points: ResourceChartPoint[] = raw.map((r, i) => {
      const x = raw.length === 1 ? w / 2 : padX + i * stepX;
      const y = h - padY - (r.value / maxVal) * (h - padY * 2);
      return { ...r, x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
    });

    let linePath = '';
    if (points.length >= 2) {
      linePath = `M ${points[0].x} ${points[0].y}`;
      for (let i = 1; i < points.length; i++) {
        const prev = points[i - 1];
        const curr = points[i];
        const cx = ((prev.x + curr.x) / 2).toFixed(1);
        linePath += ` C ${cx} ${prev.y}, ${cx} ${curr.y}, ${curr.x} ${curr.y}`;
      }
    }

    const areaPath =
      points.length >= 2
        ? `${linePath} L ${points[points.length - 1].x} ${h - padY} L ${points[0].x} ${h - padY} Z`
        : '';

    return { points, linePath, areaPath, hasSeries: points.length >= 2 };
  });

  ngOnInit(): void {
    this.refreshAll();
  }

  refreshAll(): void {
    this.infra.loadProviders();
    this.infra.loadLiveMonitoring();
    this.infra.loadAlerts();
  }

  shortName(p: ProviderInventoryItem): string {
    const map: Record<string, string> = {
      render: 'Render',
      mongodb: 'MongoDB',
      mongodb_atlas: 'MongoDB',
      supabase: 'Supabase',
      supabase_storage: 'Supabase',
      euler: 'Euler',
      euler_stream: 'Euler',
      tiktok: 'TikTok Dev',
      tiktok_developers: 'TikTok Dev',
      brevo: 'Brevo',
      github: 'GitHub',
      github_actions: 'GitHub',
    };
    return map[p.providerId.toLowerCase()] || p.name.split(' ')[0];
  }

  primaryMetric(p: ProviderInventoryItem): { display: string; pct: number; light: string } {
    const res = p.resources[0];
    if (!res) return { display: '—', pct: 0, light: 'unknown' };
    if (res.quota.limit !== null && res.quota.usedPercent !== null) {
      return {
        display: `${Math.round(res.quota.usedPercent)}%`,
        pct: Math.min(100, Math.max(4, res.quota.usedPercent)),
        light: res.quota.trafficLight,
      };
    }
    if (res.quota.consumed !== null) {
      return {
        display: `${res.quota.consumed}`,
        pct: res.quota.consumed > 0 ? 18 : 0,
        light: res.quota.trafficLight,
      };
    }
    return { display: '—', pct: 0, light: res.quota.trafficLight };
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
