import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ChartPoint } from '../../../../models/infra.models';
import { InfraService } from '../../../../services/infra.service';
import { BarChartComponent } from '../../../../shared/infra/bar-chart';
import { CapacityBarComponent } from '../../../../shared/infra/capacity-bar';
import { HelpTipComponent } from '../../../../shared/infra/help-tip';
import { StateViewComponent } from '../../../../shared/infra/state-view';

@Component({
  selector: 'app-configuracion-panel',
  standalone: true,
  imports: [CommonModule, FormsModule, BarChartComponent, CapacityBarComponent, HelpTipComponent, StateViewComponent],
  templateUrl: './configuracion-panel.html',
  styleUrls: ['./configuracion-panel.css'],
})
export class ConfiguracionPanel implements OnInit {
  readonly infra = inject(InfraService);

  readonly rangeDays = signal<number>(7);
  readonly message = signal<string | null>(null);
  readonly error = signal<string | null>(null);

  budgetMb = 35;
  minuteDays = 3;
  hourDays = 30;
  dayDays = 365;
  persistenceEnabled = true;

  resolutionLabel(res: string): string {
    const map: Record<string, string> = { minute: 'Por minuto', hour: 'Por hora', day: 'Diaria' };
    return map[res] || res;
  }

  readonly rssSeriesPoints = computed<ChartPoint[]>(() => {
    const r = this.infra.retentionData();
    if (!r) return [];
    return r.series.slice(-24).map((s) => ({
      label: s.label.slice(11, 16) || s.label,
      value: s.avgRssMb ?? 0,
    }));
  });

  constructor() {
    effect(() => {
      const cfg = this.infra.retentionData()?.config;
      if (cfg) {
        this.budgetMb = cfg.telemetryBudgetMb;
        this.minuteDays = cfg.minuteRetentionDays;
        this.hourDays = cfg.hourRetentionDays;
        this.dayDays = cfg.dayRetentionDays;
        this.persistenceEnabled = cfg.persistenceEnabled;
      }
    });
  }

  ngOnInit(): void {
    this.infra.loadRetention(this.rangeDays());
  }

  changeRange(days: number): void {
    this.rangeDays.set(days);
    this.infra.loadRetention(days);
  }

  saveConfig(): void {
    this.error.set(null);
    this.message.set(null);
    this.infra
      .updateRetentionConfig({
        telemetryBudgetMb: this.budgetMb,
        minuteRetentionDays: this.minuteDays,
        hourRetentionDays: this.hourDays,
        dayRetentionDays: this.dayDays,
        persistenceEnabled: this.persistenceEnabled,
      })
      .subscribe({
        next: () => {
          this.message.set('Políticas de retención y presupuesto guardadas.');
          this.infra.loadRetention(this.rangeDays());
        },
        error: (err) => this.error.set(err?.error?.mensaje || 'Error al guardar retención.'),
      });
  }

  triggerCleanup(aggressive = false): void {
    this.error.set(null);
    this.infra.cleanupRetention(aggressive).subscribe({
      next: (res) => {
        this.message.set(`Limpieza ejecutada solo sobre telemetría autorizada: ${res.deletedCount} documentos eliminados.`);
        this.infra.loadRetention(this.rangeDays());
      },
      error: (err) => this.error.set(err?.error?.mensaje || 'No se pudo ejecutar la limpieza.'),
    });
  }

  flushNow(): void {
    this.infra.flushRetention().subscribe({
      next: () => {
        this.message.set('Snapshot de telemetría persistido en buckets minuto/hora/día.');
        this.infra.loadRetention(this.rangeDays());
      },
      error: (err) => this.error.set(err?.error?.mensaje || 'No se pudo persistir el snapshot.'),
    });
  }
}
