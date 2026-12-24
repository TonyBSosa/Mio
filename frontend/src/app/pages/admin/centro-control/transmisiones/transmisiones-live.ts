import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ChartPoint, LiveCaptureItem } from '../../../../models/infra.models';
import { InfraService } from '../../../../services/infra.service';
import { BarChartComponent } from '../../../../shared/infra/bar-chart';
import { CapacityBarComponent } from '../../../../shared/infra/capacity-bar';
import { HelpTipComponent } from '../../../../shared/infra/help-tip';
import { LineChartComponent } from '../../../../shared/infra/line-chart';
import { ProvenanceBadgeComponent } from '../../../../shared/infra/provenance-badge';
import { StateViewComponent } from '../../../../shared/infra/state-view';

@Component({
  selector: 'app-transmisiones-live',
  standalone: true,
  imports: [
    FormsModule,
    LineChartComponent,
    BarChartComponent,
    CapacityBarComponent,
    HelpTipComponent,
    ProvenanceBadgeComponent,
    StateViewComponent,
  ],
  templateUrl: './transmisiones-live.html',
  styleUrls: ['./transmisiones-live.css'],
})
export class TransmisionesLive implements OnInit {
  readonly infra = inject(InfraService);

  readonly search = signal('');
  readonly statusFilter = signal('');
  readonly providerFilter = signal('');
  readonly sortField = signal<'startedAt' | 'comments' | 'duration' | 'queue'>('startedAt');
  readonly sortAsc = signal(false);
  readonly page = signal(1);
  readonly pageSize = 10;
  readonly selectedCapture = signal<LiveCaptureItem | null>(null);

  readonly activeSeries = computed<ChartPoint[]>(() =>
    (this.infra.streamsData()?.series || []).map((s) => ({ label: s.label, value: s.activeLives })),
  );
  readonly commentsSeries = computed<ChartPoint[]>(() =>
    (this.infra.streamsData()?.series || []).map((s) => ({ label: s.label, value: s.comments })),
  );
  readonly reservationsSeries = computed<ChartPoint[]>(() =>
    (this.infra.streamsData()?.series || []).map((s) => ({ label: s.label, value: s.reservations })),
  );
  readonly queueSeries = computed<ChartPoint[]>(() =>
    (this.infra.streamsData()?.series || []).map((s) => ({ label: s.label, value: s.maxQueueDepth })),
  );

  readonly sortedCaptures = computed(() => {
    const items = [...(this.infra.streamsData()?.captures || [])];
    const f = this.sortField();
    const dir = this.sortAsc() ? 1 : -1;
    items.sort((a, b) => {
      if (f === 'comments') return (a.events.commentsReceived - b.events.commentsReceived) * dir;
      if (f === 'duration') return (a.durationSeconds - b.durationSeconds) * dir;
      if (f === 'queue') return (a.events.currentQueueDepth - b.events.currentQueueDepth) * dir;
      return a.startedAt.localeCompare(b.startedAt) * dir;
    });
    return items;
  });

  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.sortedCaptures().length / this.pageSize)));
  readonly pagedCaptures = computed(() => {
    const p = Math.min(this.page(), this.totalPages());
    const start = (p - 1) * this.pageSize;
    return this.sortedCaptures().slice(start, start + this.pageSize);
  });

  ngOnInit(): void {
    this.refresh();
  }

  refresh(): void {
    this.infra.loadLiveStreams({
      status: this.statusFilter(),
      provider: this.providerFilter(),
      q: this.search(),
    });
  }

  sortBy(field: 'startedAt' | 'comments' | 'duration' | 'queue'): void {
    if (this.sortField() === field) {
      this.sortAsc.update((v) => !v);
    } else {
      this.sortField.set(field);
      this.sortAsc.set(false);
    }
  }

  select(item: LiveCaptureItem): void {
    this.selectedCapture.set(item);
  }
}
