import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ChartPoint, RefreshIntervalMs } from '../../../../models/infra.models';
import { InfraService } from '../../../../services/infra.service';
import { BarChartComponent } from '../../../../shared/infra/bar-chart';
import { CapacityBarComponent } from '../../../../shared/infra/capacity-bar';
import { DataTableComponent, TableColumn } from '../../../../shared/infra/data-table';
import { HealthPillComponent } from '../../../../shared/infra/health-pill';
import { HelpTipComponent } from '../../../../shared/infra/help-tip';
import { LineChartComponent } from '../../../../shared/infra/line-chart';
import { ProvenanceBadgeComponent } from '../../../../shared/infra/provenance-badge';
import { StateViewComponent } from '../../../../shared/infra/state-view';

@Component({
  selector: 'app-monitoreo-vivo',
  standalone: true,
  imports: [
    FormsModule,
    LineChartComponent,
    BarChartComponent,
    CapacityBarComponent,
    HealthPillComponent,
    HelpTipComponent,
    DataTableComponent,
    StateViewComponent,
    ProvenanceBadgeComponent,
  ],
  templateUrl: './monitoreo-vivo.html',
  styleUrls: ['./monitoreo-vivo.css'],
})
export class MonitoreoVivo implements OnInit {
  readonly infra = inject(InfraService);
  private readonly destroyRef = inject(DestroyRef);

  readonly refreshMs = signal<RefreshIntervalMs>(15000);
  readonly isHidden = signal<boolean>(typeof document !== 'undefined' ? document.hidden : false);
  readonly nowTick = signal<number>(Date.now());
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private staleTimer: ReturnType<typeof setInterval> | null = null;

  readonly routeColumns: TableColumn[] = [
    { key: 'route', label: 'Ruta normalizada', mono: true },
    { key: 'count', label: 'Solicitudes', mono: true },
    { key: 'avgMs', label: 'Prom (ms)', mono: true },
    { key: 'maxMs', label: 'Máx (ms)', mono: true },
    { key: 'errors', label: '5xx', mono: true },
  ];

  readonly isStale = computed(() => {
    const data = this.infra.liveData();
    if (!data) return false;
    const ageMs = this.nowTick() - new Date(data.fetchedAt).getTime();
    const threshold = this.refreshMs() > 0 ? this.refreshMs() * 2 + 5000 : 120000;
    return ageMs > threshold;
  });

  readonly cpuSeries = computed<ChartPoint[]>(() =>
    (this.infra.liveData()?.runtime.series || []).slice(-20).map((s) => ({
      label: s.timestamp.slice(11, 19),
      value: s.cpuPercent,
    })),
  );

  readonly memSeries = computed<ChartPoint[]>(() =>
    (this.infra.liveData()?.runtime.series || []).slice(-20).map((s) => ({
      label: s.timestamp.slice(11, 19),
      value: s.rssMb,
    })),
  );

  readonly reqSeries = computed<ChartPoint[]>(() =>
    (this.infra.liveData()?.http.commercial?.series || []).slice(-20).map((s) => ({
      label: s.label,
      value: s.count,
    })),
  );

  readonly latSeries = computed<ChartPoint[]>(() =>
    (this.infra.liveData()?.http.commercial?.series || []).slice(-20).map((s) => ({
      label: s.label,
      value: s.avgMs,
    })),
  );

  readonly statusDist = computed<ChartPoint[]>(() => {
    const st = this.infra.liveData()?.http.commercial?.status;
    if (!st) return [];
    return [
      { label: '2xx', value: st.s2xx },
      { label: '3xx', value: st.s3xx },
      { label: '4xx', value: st.s4xx },
      { label: '5xx', value: st.s5xx },
      { label: '499', value: st.aborted },
    ];
  });

  ngOnInit(): void {
    this.infra.loadLiveMonitoring();
    this.restartPolling();

    this.staleTimer = setInterval(() => this.nowTick.set(Date.now()), 5000);

    const onVisibility = () => {
      const hidden = typeof document !== 'undefined' ? document.hidden : false;
      this.isHidden.set(hidden);
      if (!hidden && this.refreshMs() > 0) {
        this.infra.loadLiveMonitoring();
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibility);
    }

    this.destroyRef.onDestroy(() => {
      if (this.pollTimer) clearInterval(this.pollTimer);
      if (this.staleTimer) clearInterval(this.staleTimer);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibility);
      }
    });
  }

  setRefreshInterval(ms: RefreshIntervalMs): void {
    this.refreshMs.set(Number(ms) as RefreshIntervalMs);
    this.restartPolling();
  }

  manualRefresh(): void {
    this.infra.loadLiveMonitoring();
  }

  private restartPolling(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    const ms = this.refreshMs();
    if (ms > 0) {
      this.pollTimer = setInterval(() => {
        if (!this.isHidden()) {
          this.infra.loadLiveMonitoring();
        }
      }, ms);
    }
  }
}
