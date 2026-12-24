import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { catchError, forkJoin, of } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  AlertRuleItem,
  AlertsDashboard,
  CapacityAssessment,
  CostSimulationParams,
  CostSimulationResult,
  CostsDashboard,
  CurrencyCode,
  DatabaseSnapshot,
  EconomicConfig,
  EconomicLedgerEntry,
  ExecutiveOverview,
  FoundersSlotPlan,
  GrowthDashboard,
  HttpSnapshot,
  IncidentState,
  InfraIncidentItem,
  InfraPeriod,
  InfraSubsectionMeta,
  LiveMonitoringBundle,
  LiveSnapshot,
  ProfitabilityDashboard,
  ProfitabilityParams,
  ProviderInventoryItem,
  ProvidersInventoryResponse,
  RetentionConfig,
  RetentionDashboard,
  RuntimeSnapshot,
  SavedCostScenario,
  SavedProfitabilityScenario,
  SocketSnapshot,
} from '../models/infra.models';
import { AuthService } from './auth.service';
import { createSyntheticOverview, createUnavailableOverview } from './infra-synthetic.provider';

export const INFRA_SUBSECTIONS: InfraSubsectionMeta[] = [
  { id: 'resumen', route: 'resumen', label: 'Resumen ejecutivo', group: 'resumen', readyInPhase: 'INFRA-02', summary: 'Panorama general de MIO en menos de 15 segundos.' },
  { id: 'en-vivo', route: 'en-vivo', label: 'Monitoreo en vivo', group: 'operaciones', readyInPhase: 'INFRA-03', summary: 'Proceso Node.js, HTTP, Socket.IO y MongoDB en tiempo real.' },
  { id: 'transmisiones', route: 'transmisiones', label: 'Transmisiones', group: 'operaciones', readyInPhase: 'INFRA-04', summary: 'Capturas activas, colas, tasas de comentarios y límites.' },
  { id: 'infraestructura', route: 'infraestructura', label: 'Infraestructura', group: 'operaciones', readyInPhase: 'INFRA-05', summary: 'Inventario y cuotas de Render, Atlas, Supabase, Euler, TikTok y Brevo.' },
  { id: 'capacidad', route: 'capacidad', label: 'Capacidad', group: 'operaciones', readyInPhase: 'INFRA-06', summary: 'Capacidad configurada vs validada y simulador de carga.' },
  { id: 'costos', route: 'costos', label: 'Costos', group: 'negocio', readyInPhase: 'INFRA-07', summary: 'Gasto real/estimado en USD y HNL, escalones y alternativas.' },
  { id: 'rentabilidad', route: 'rentabilidad', label: 'Rentabilidad', group: 'negocio', readyInPhase: 'INFRA-08', summary: 'Simulador financiero, MRR, ARR y punto de equilibrio.' },
  { id: 'crecimiento', route: 'crecimiento', label: 'Crecimiento', group: 'negocio', readyInPhase: 'INFRA-09', summary: 'Actividad DAU/WAU/MAU, embudo comercial y planificación.' },
  { id: 'alertas', route: 'alertas', label: 'Alertas', group: 'administracion', readyInPhase: 'INFRA-10', summary: 'Umbrales configurables, histéresis y preferencias.' },
  { id: 'incidencias', route: 'incidencias', label: 'Incidentes', group: 'administracion', readyInPhase: 'INFRA-10', summary: 'Registro, evidencia, reconocimiento y guías de respuesta.' },
  { id: 'configuracion', route: 'configuracion', label: 'Configuración y retención', group: 'administracion', readyInPhase: 'INFRA-11', summary: 'Presupuesto 35 MB, agregación minuto/hora/día y limpieza.' },
];

@Injectable({ providedIn: 'root' })
export class InfraService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly apiBase = environment.apiUrl + '/admin/infra';

  readonly isProduction = environment.production;
  readonly subsections = INFRA_SUBSECTIONS;

  readonly period = signal<InfraPeriod>('today');
  readonly currency = signal<CurrencyCode>('USD');
  readonly exchangeRateHnl = signal<number>(27);
  readonly darkMode = signal<boolean>(false);
  readonly syntheticMode = signal<boolean>(false);

  readonly loading = signal<boolean>(false);
  readonly error = signal<string | null>(null);
  readonly backendPending = signal<boolean>(false);
  readonly overview = signal<ExecutiveOverview>(createUnavailableOverview('today'));

  readonly liveLoading = signal<boolean>(false);
  readonly liveError = signal<string | null>(null);
  readonly liveData = signal<LiveMonitoringBundle | null>(null);
  private liveInFlight = false;

  readonly streamsLoading = signal<boolean>(false);
  readonly streamsError = signal<string | null>(null);
  readonly streamsData = signal<LiveSnapshot | null>(null);

  readonly providersLoading = signal<boolean>(false);
  readonly providersError = signal<string | null>(null);
  readonly providersData = signal<ProvidersInventoryResponse | null>(null);

  readonly capacityLoading = signal<boolean>(false);
  readonly capacityError = signal<string | null>(null);
  readonly capacityData = signal<CapacityAssessment | null>(null);

  readonly costsLoading = signal<boolean>(false);
  readonly costsError = signal<string | null>(null);
  readonly costsData = signal<CostsDashboard | null>(null);

  readonly profitabilityLoading = signal<boolean>(false);
  readonly profitabilityError = signal<string | null>(null);
  readonly profitabilityData = signal<ProfitabilityDashboard | null>(null);

  readonly growthLoading = signal<boolean>(false);
  readonly growthError = signal<string | null>(null);
  readonly growthData = signal<GrowthDashboard | null>(null);

  readonly alertsLoading = signal<boolean>(false);
  readonly alertsError = signal<string | null>(null);
  readonly alertsData = signal<AlertsDashboard | null>(null);

  readonly retentionLoading = signal<boolean>(false);
  readonly retentionError = signal<string | null>(null);
  readonly retentionData = signal<RetentionDashboard | null>(null);

  readonly canUseSynthetic = computed(() => !this.isProduction);

  private authOptions() {
    return {
      headers: new HttpHeaders({
        Authorization: 'Bearer ' + this.auth.getToken(),
      }),
    };
  }

  setPeriod(next: InfraPeriod): void {
    this.period.set(next);
    this.loadOverview();
  }

  setCurrency(next: CurrencyCode): void {
    this.currency.set(next);
  }

  toggleDarkMode(): void {
    this.darkMode.update((v) => !v);
  }

  setSyntheticMode(enabled: boolean): void {
    if (this.isProduction) {
      this.syntheticMode.set(false);
      return;
    }
    this.syntheticMode.set(enabled);
    this.loadOverview();
  }

  formatMoney(usdValue: number | null | undefined): string {
    if (usdValue === null || usdValue === undefined || !Number.isFinite(usdValue)) {
      return '—';
    }
    if (this.currency() === 'HNL') {
      const hnl = usdValue * this.exchangeRateHnl();
      return `L ${hnl.toLocaleString('es-HN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }
    return `$${usdValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  loadOverview(): void {
    const p = this.period();
    if (this.syntheticMode() && !this.isProduction) {
      const syn = createSyntheticOverview(p);
      if (syn) {
        this.error.set(null);
        this.backendPending.set(false);
        this.overview.set(syn);
        return;
      }
    }

    this.loading.set(true);
    this.error.set(null);
    const params = new HttpParams().set('period', p);

    this.http
      .get<ExecutiveOverview>(`${this.apiBase}/overview`, { ...this.authOptions(), params })
      .pipe(
        catchError((err) => {
          const status = err?.status;
          if (status === 401 || status === 403) {
            this.error.set('Acceso administrativo requerido o sesión expirada.');
          } else {
            this.backendPending.set(true);
          }
          return of(createUnavailableOverview(p));
        }),
      )
      .subscribe((data) => {
        this.overview.set(data);
        this.loading.set(false);
      });
  }

  loadLiveMonitoring(): void {
    if (this.liveInFlight) return;
    this.liveInFlight = true;
    this.liveLoading.set(true);
    this.liveError.set(null);
    const opts = this.authOptions();

    forkJoin({
      runtime: this.http.get<RuntimeSnapshot>(`${this.apiBase}/runtime`, opts),
      http: this.http.get<HttpSnapshot>(`${this.apiBase}/http`, opts),
      socket: this.http.get<SocketSnapshot>(`${this.apiBase}/socket`, opts),
      database: this.http.get<DatabaseSnapshot>(`${this.apiBase}/database`, opts),
    })
      .pipe(
        catchError((err) => {
          const status = err?.status;
          this.liveError.set(
            status === 401 || status === 403
              ? 'Acceso administrativo requerido o sesión expirada.'
              : 'No se pudieron obtener las métricas en vivo del backend.',
          );
          return of(null);
        }),
      )
      .subscribe((res) => {
        if (res) {
          this.liveData.set({ ...res, fetchedAt: new Date().toISOString() });
        }
        this.liveLoading.set(false);
        this.liveInFlight = false;
      });
  }

  loadLiveStreams(filters: { status?: string; provider?: string; q?: string } = {}): void {
    this.streamsLoading.set(true);
    this.streamsError.set(null);
    let params = new HttpParams();
    if (filters.status) params = params.set('status', filters.status);
    if (filters.provider) params = params.set('provider', filters.provider);
    if (filters.q) params = params.set('q', filters.q);

    this.http
      .get<LiveSnapshot>(`${this.apiBase}/live`, { ...this.authOptions(), params })
      .pipe(
        catchError((err) => {
          const status = err?.status;
          this.streamsError.set(
            status === 401 || status === 403
              ? 'Acceso administrativo requerido o sesión expirada.'
              : 'No se pudo consultar el monitor de transmisiones LIVE.',
          );
          return of(null);
        }),
      )
      .subscribe((res) => {
        if (res) this.streamsData.set(res);
        this.streamsLoading.set(false);
      });
  }

  loadProviders(): void {
    this.providersLoading.set(true);
    this.providersError.set(null);
    this.http
      .get<ProvidersInventoryResponse>(`${this.apiBase}/providers`, this.authOptions())
      .pipe(
        catchError((err) => {
          const status = err?.status;
          this.providersError.set(
            status === 401 || status === 403
              ? 'Acceso administrativo requerido o sesión expirada.'
              : 'No se pudo consultar el inventario de proveedores.',
          );
          return of(null);
        }),
      )
      .subscribe((res) => {
        if (res) this.providersData.set(res);
        this.providersLoading.set(false);
      });
  }

  updateProvider(providerId: string, payload: Partial<ProviderInventoryItem> & { reason?: string }) {
    return this.http.put<ProviderInventoryItem>(`${this.apiBase}/providers/${providerId}`, payload, this.authOptions());
  }

  loadCapacity(): void {
    this.capacityLoading.set(true);
    this.capacityError.set(null);
    this.http
      .get<CapacityAssessment>(`${this.apiBase}/capacity`, this.authOptions())
      .pipe(
        catchError((err) => {
          const status = err?.status;
          this.capacityError.set(
            status === 401 || status === 403
              ? 'Acceso administrativo requerido o sesión expirada.'
              : 'No se pudo consultar la evaluación de capacidad.',
          );
          return of(null);
        }),
      )
      .subscribe((res) => {
        if (res) this.capacityData.set(res);
        this.capacityLoading.set(false);
      });
  }

  loadCosts(profile: 'low' | 'normal' | 'high' = 'normal'): void {
    this.costsLoading.set(true);
    this.costsError.set(null);
    const params = new HttpParams().set('profile', profile);
    this.http
      .get<CostsDashboard>(`${this.apiBase}/costs`, { ...this.authOptions(), params })
      .pipe(
        catchError((err) => {
          const status = err?.status;
          this.costsError.set(
            status === 401 || status === 403
              ? 'Acceso administrativo requerido o sesión expirada.'
              : 'No se pudo consultar el centro de costos.',
          );
          return of(null);
        }),
      )
      .subscribe((res) => {
        if (res) {
          this.costsData.set(res);
          if (res.exchangeRateHnl > 0) this.exchangeRateHnl.set(res.exchangeRateHnl);
        }
        this.costsLoading.set(false);
      });
  }

  updateCostsConfig(payload: Partial<EconomicConfig>) {
    return this.http.put<EconomicConfig>(`${this.apiBase}/costs/config`, payload, this.authOptions());
  }

  simulateCosts(params: Partial<CostSimulationParams>) {
    return this.http.post<CostSimulationResult>(`${this.apiBase}/costs/simulate`, params, this.authOptions());
  }

  saveCostScenario(payload: { name: string; profile: string; notes?: string; params: CostSimulationParams }) {
    return this.http.post<SavedCostScenario>(`${this.apiBase}/costs/scenarios`, payload, this.authOptions());
  }

  deleteCostScenario(id: string) {
    return this.http.delete<{ deletedId: string }>(`${this.apiBase}/costs/scenarios/${id}`, this.authOptions());
  }

  addLedgerEntry(payload: {
    entryType: string;
    label: string;
    providerId?: string;
    costClass?: string;
    amountOriginal: number;
    currencyOriginal: CurrencyCode;
    periodKey?: string;
    notes?: string;
  }) {
    return this.http.post<EconomicLedgerEntry>(`${this.apiBase}/costs/ledger`, payload, this.authOptions());
  }

  loadProfitability(): void {
    this.profitabilityLoading.set(true);
    this.profitabilityError.set(null);
    this.http
      .get<ProfitabilityDashboard>(`${this.apiBase}/profitability`, this.authOptions())
      .pipe(
        catchError((err) => {
          const status = err?.status;
          this.profitabilityError.set(
            status === 401 || status === 403
              ? 'Acceso administrativo requerido o sesión expirada.'
              : 'No se pudo consultar el simulador de rentabilidad.',
          );
          return of(null);
        }),
      )
      .subscribe((res) => {
        if (res) {
          this.profitabilityData.set(res);
          if (res.exchangeRateHnl > 0) this.exchangeRateHnl.set(res.exchangeRateHnl);
        }
        this.profitabilityLoading.set(false);
      });
  }

  simulateProfitability(params: Partial<ProfitabilityParams>) {
    return this.http.post<ProfitabilityDashboard>(`${this.apiBase}/profitability/simulate`, params, this.authOptions());
  }

  saveProfitabilityScenario(payload: { name: string; notes?: string; params: ProfitabilityParams }) {
    return this.http.post<SavedProfitabilityScenario>(`${this.apiBase}/profitability/scenarios`, payload, this.authOptions());
  }

  duplicateProfitabilityScenario(id: string) {
    return this.http.post<SavedProfitabilityScenario>(`${this.apiBase}/profitability/scenarios/${id}/duplicate`, {}, this.authOptions());
  }

  deleteProfitabilityScenario(id: string) {
    return this.http.delete<{ deletedId: string }>(`${this.apiBase}/profitability/scenarios/${id}`, this.authOptions());
  }

  loadGrowth(scenario: 'conservative' | 'base' | 'optimistic' = 'base', horizon = 12): void {
    this.growthLoading.set(true);
    this.growthError.set(null);
    const params = new HttpParams().set('scenario', scenario).set('horizon', String(horizon));
    this.http
      .get<GrowthDashboard>(`${this.apiBase}/growth`, { ...this.authOptions(), params })
      .pipe(
        catchError((err) => {
          const status = err?.status;
          this.growthError.set(
            status === 401 || status === 403
              ? 'Acceso administrativo requerido o sesión expirada.'
              : 'No se pudo consultar el módulo de crecimiento.',
          );
          return of(null);
        }),
      )
      .subscribe((res) => {
        if (res) this.growthData.set(res);
        this.growthLoading.set(false);
      });
  }

  planFounderSlots(payload: Partial<FoundersSlotPlan>) {
    return this.http.post<FoundersSlotPlan>(`${this.apiBase}/growth/founders-plan`, payload, this.authOptions());
  }

  loadAlerts(filters: { category?: string; severity?: string; state?: string } = {}): void {
    this.alertsLoading.set(true);
    this.alertsError.set(null);
    let params = new HttpParams();
    if (filters.category) params = params.set('category', filters.category);
    if (filters.severity) params = params.set('severity', filters.severity);
    if (filters.state) params = params.set('state', filters.state);

    this.http
      .get<AlertsDashboard>(`${this.apiBase}/alerts`, { ...this.authOptions(), params })
      .pipe(
        catchError((err) => {
          const status = err?.status;
          this.alertsError.set(
            status === 401 || status === 403
              ? 'Acceso administrativo requerido o sesión expirada.'
              : 'No se pudo consultar el motor de alertas.',
          );
          return of(null);
        }),
      )
      .subscribe((res) => {
        if (res) this.alertsData.set(res);
        this.alertsLoading.set(false);
      });
  }

  updateAlertRule(ruleId: string, patch: Partial<AlertRuleItem> & { silenceMinutes?: number }) {
    return this.http.put<AlertRuleItem>(`${this.apiBase}/alerts/rules/${ruleId}`, patch, this.authOptions());
  }

  updateIncidentState(id: string, state: IncidentState) {
    return this.http.put<InfraIncidentItem>(`${this.apiBase}/alerts/incidents/${id}/state`, { state }, this.authOptions());
  }

  updateAlertPreferences(patch: { externalEnabled?: boolean; maxDailyEmails?: number; cooldownMinutes?: number }) {
    return this.http.put(`${this.apiBase}/alerts/preferences`, patch, this.authOptions());
  }

  testAlertNotifyMock() {
    return this.http.post(`${this.apiBase}/alerts/test-notify`, {}, this.authOptions());
  }

  loadRetention(days = 7): void {
    this.retentionLoading.set(true);
    this.retentionError.set(null);
    const params = new HttpParams().set('days', String(days));
    this.http
      .get<RetentionDashboard>(`${this.apiBase}/retention`, { ...this.authOptions(), params })
      .pipe(
        catchError((err) => {
          const status = err?.status;
          this.retentionError.set(
            status === 401 || status === 403
              ? 'Acceso administrativo requerido o sesión expirada.'
              : 'No se pudo consultar el historial y retención.',
          );
          return of(null);
        }),
      )
      .subscribe((res) => {
        if (res) this.retentionData.set(res);
        this.retentionLoading.set(false);
      });
  }

  updateRetentionConfig(patch: Partial<RetentionConfig>) {
    return this.http.put<RetentionConfig>(`${this.apiBase}/retention/config`, patch, this.authOptions());
  }

  cleanupRetention(aggressive = false) {
    return this.http.post<{ deletedCount: number; cleanedAt: string }>(`${this.apiBase}/retention/cleanup`, { aggressive }, this.authOptions());
  }

  flushRetention() {
    return this.http.post(`${this.apiBase}/retention/flush`, {}, this.authOptions());
  }
}
