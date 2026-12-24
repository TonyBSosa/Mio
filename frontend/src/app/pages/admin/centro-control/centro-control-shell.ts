import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { InfraService } from '../../../services/infra.service';
import { ControlsBarComponent } from '../../../shared/infra/controls-bar';

@Component({
  selector: 'app-centro-control-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ControlsBarComponent],
  templateUrl: './centro-control-shell.html',
  styleUrls: ['./centro-control-shell.css'],
})
export class CentroControlShell {
  readonly infra = inject(InfraService);
  readonly mobileNavOpen = signal(false);

  readonly resumenItem = computed(() => this.infra.subsections.find((s) => s.group === 'resumen'));
  readonly operacionesItems = computed(() => this.infra.subsections.filter((s) => s.group === 'operaciones'));
  readonly negocioItems = computed(() => this.infra.subsections.filter((s) => s.group === 'negocio'));
  readonly adminItems = computed(() => this.infra.subsections.filter((s) => s.group === 'administracion'));

  readonly activeAlertCount = computed(() => {
    const al = this.infra.alertsData()?.summary?.activeCount;
    if (typeof al === 'number') return al;
    const ov = this.infra.overview().general.activeIncidents.value;
    return typeof ov === 'number' ? ov : 0;
  });

  closeMobileNav(): void {
    this.mobileNavOpen.set(false);
  }
}
