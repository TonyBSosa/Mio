import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { InfraPeriod } from '../../../models/infra.models';
import { AuthService } from '../../../services/auth.service';
import { InfraService } from '../../../services/infra.service';

@Component({
  selector: 'app-centro-control-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, FormsModule],
  templateUrl: './centro-control-shell.html',
  styleUrls: ['./centro-control-shell.css', '../../../shared/infra/crystal-tokens.css'],
})
export class CentroControlShell {
  readonly infra = inject(InfraService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router, { optional: true });

  readonly mobileNavOpen = signal(false);
  readonly sidebarCollapsed = signal(false);
  readonly adminMenuOpen = signal(false);
  readonly currentPath = signal(this.router?.url || '/admin/centro-control/resumen');

  readonly resumenItem = computed(() => this.infra.subsections.find((s) => s.group === 'resumen'));
  readonly operacionesItems = computed(() => this.infra.subsections.filter((s) => s.group === 'operaciones'));
  readonly negocioItems = computed(() => this.infra.subsections.filter((s) => s.group === 'negocio'));
  readonly adminItems = computed(() => this.infra.subsections.filter((s) => s.group === 'administracion'));

  readonly activeSection = computed(() => {
    const url = this.currentPath();
    return this.infra.subsections.find((s) => url.includes('/' + s.route)) || this.resumenItem();
  });

  readonly activeAlertCount = computed(() => {
    const al = this.infra.alertsData()?.summary?.activeCount;
    if (typeof al === 'number') return al;
    const ov = this.infra.overview().general.activeIncidents.value;
    return typeof ov === 'number' ? ov : 0;
  });

  readonly environmentTag = computed(() => {
    if (this.infra.syntheticMode()) return 'SIMULADO · DEV';
    return this.infra.isProduction ? 'PROD' : 'DEV';
  });

  readonly adminInitials = computed(() => {
    const authAny = this.auth as unknown as { getUsuarioActual?: () => { nombre?: string } | null };
    const name = authAny?.getUsuarioActual?.()?.nombre || 'Admin';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return name.slice(0, 2).toUpperCase();
  });

  constructor() {
    this.router?.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe((e) => this.currentPath.set(e.urlAfterRedirects));
  }

  onPeriodChange(period: InfraPeriod): void {
    this.infra.setPeriod(period);
  }

  closeMobileNav(): void {
    this.mobileNavOpen.set(false);
  }

  toggleSidebarCollapse(): void {
    this.sidebarCollapsed.update((v) => !v);
  }

  toggleAdminMenu(event: Event): void {
    event.stopPropagation();
    this.adminMenuOpen.update((v) => !v);
  }

  logout(): void {
    this.adminMenuOpen.set(false);
    const authAny = this.auth as unknown as { logout?: () => void };
    authAny?.logout?.();
  }

  @HostListener('document:click')
  onDocClick(): void {
    if (this.adminMenuOpen()) this.adminMenuOpen.set(false);
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.adminMenuOpen.set(false);
  }
}
