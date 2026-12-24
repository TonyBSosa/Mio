import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AlertRuleItem } from '../../../../models/infra.models';
import { InfraService } from '../../../../services/infra.service';
import { HelpTipComponent } from '../../../../shared/infra/help-tip';
import { StateViewComponent } from '../../../../shared/infra/state-view';

@Component({
  selector: 'app-alertas-panel',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, HelpTipComponent, StateViewComponent],
  templateUrl: './alertas-panel.html',
  styleUrls: ['./alertas-panel.css'],
})
export class AlertasPanel implements OnInit {
  readonly infra = inject(InfraService);

  readonly message = signal<string | null>(null);
  readonly error = signal<string | null>(null);

  filterCategory = '';
  filterSeverity = '';
  maxDailyEmails = 5;
  cooldownMinutes = 60;

  categoryLabel(cat: string): string {
    const map: Record<string, string> = { infrastructure: 'Infraestructura', live: 'Transmisiones', providers: 'Proveedores', economics: 'Economía' };
    return map[cat] || cat;
  }

  severityLabel(sev: string): string {
    const map: Record<string, string> = { critical: 'Crítica', high: 'Alta', warning: 'Advertencia', info: 'Informativa' };
    return map[sev] || sev;
  }

  formatUnit(val: number, unit: string): string {
    if (val === 1 && unit === 'proveedores') return '1 proveedor';
    if (val === 1 && unit === 'capturas') return '1 captura';
    return `${val} ${unit}`.trim();
  }

  ngOnInit(): void {
    this.infra.loadAlerts();
  }

  applyFilters(): void {
    this.infra.loadAlerts({ category: this.filterCategory, severity: this.filterSeverity });
  }

  toggleRule(rule: AlertRuleItem): void {
    this.infra.updateAlertRule(rule.ruleId, { enabled: !rule.enabled }).subscribe({
      next: () => {
        this.message.set(`Regla ${rule.ruleId} actualizada.`);
        this.applyFilters();
      },
      error: (err) => this.error.set(err?.error?.mensaje || 'No se pudo actualizar la regla.'),
    });
  }

  silenceRule(rule: AlertRuleItem, minutes: number): void {
    this.infra.updateAlertRule(rule.ruleId, { silenceMinutes: minutes }).subscribe({
      next: () => {
        this.message.set(`Regla ${rule.ruleId} silenciada por ${minutes} min.`);
        this.applyFilters();
      },
      error: (err) => this.error.set(err?.error?.mensaje || 'No se pudo silenciar la regla.'),
    });
  }

  savePreferences(): void {
    this.infra
      .updateAlertPreferences({ maxDailyEmails: this.maxDailyEmails, cooldownMinutes: this.cooldownMinutes })
      .subscribe({
        next: () => {
          this.message.set('Preferencias de notificación actualizadas (adaptador Brevo deshabilitado por defecto).');
          this.applyFilters();
        },
        error: (err) => this.error.set(err?.error?.mensaje || 'Error al guardar preferencias.'),
      });
  }

  runMockNotification(): void {
    this.infra.testAlertNotifyMock().subscribe({
      next: () => {
        this.message.set('Prueba mock ejecutada sin envío real ni consumo de Brevo.');
        this.applyFilters();
      },
      error: (err) => this.error.set(err?.error?.mensaje || 'Error en prueba mock.'),
    });
  }
}
