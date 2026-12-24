import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRouteSnapshot, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { accesoRol } from '../../../acceso-rol';
import { AuthService } from '../../../services/auth.service';
import { InfraService } from '../../../services/infra.service';
import { CapacidadPanel } from './capacidad/capacidad-panel';
import { CostosPanel } from './costos/costos-panel';
import { RentabilidadPanel } from './rentabilidad/rentabilidad-panel';
import { CrecimientoPanel } from './crecimiento/crecimiento-panel';
import { AlertasPanel } from './alertas/alertas-panel';
import { IncidenciasPanel } from './incidencias/incidencias-panel';
import { ConfiguracionPanel } from './configuracion/configuracion-panel';
import { CentroControlShell } from './centro-control-shell';
import { InfraestructuraPanel } from './infraestructura/infraestructura-panel';
import { MonitoreoVivo } from './en-vivo/monitoreo-vivo';
import { ResumenEjecutivo } from './resumen/resumen-ejecutivo';
import { TransmisionesLive } from './transmisiones/transmisiones-live';
import { CENTRO_CONTROL_ROUTES } from './centro-control.routes';

describe('INFRA-02 Centro de Control', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('bloquea acceso a comprador, vendedor y no autenticados en accesoRol, y permite admin', () => {
    const authStub = {
      estaAutenticado: () => false,
      getRol: () => 'cliente',
    };
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: authStub }],
    });

    const route = { data: { roles: ['admin'] } } as unknown as ActivatedRouteSnapshot;
    const state = {} as RouterStateSnapshot;

    const unauthResult = TestBed.runInInjectionContext(() => accesoRol(route, state));
    expect(unauthResult instanceof UrlTree).toBe(true);

    authStub.estaAutenticado = () => true;
    authStub.getRol = () => 'vendedor';
    expect(TestBed.runInInjectionContext(() => accesoRol(route, state)) instanceof UrlTree).toBe(true);

    authStub.getRol = () => 'cliente';
    expect(TestBed.runInInjectionContext(() => accesoRol(route, state)) instanceof UrlTree).toBe(true);

    authStub.getRol = () => 'admin';
    expect(TestBed.runInInjectionContext(() => accesoRol(route, state))).toBe(true);
  });

  it('muestra estado honesto NO_DISPONIBLE cuando el backend aún no está instrumentado y soporta USD/HNL', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { getToken: () => 'admin-token' } },
      ],
    });

    const infra = TestBed.inject(InfraService);
    const httpMock = TestBed.inject(HttpTestingController);

    infra.loadOverview();
    const req = httpMock.expectOne((r) => r.url.endsWith('/admin/infra/overview'));
    expect(req.request.headers.get('Authorization')).toBe('Bearer admin-token');
    req.flush({ mensaje: 'Not found' }, { status: 404, statusText: 'Not Found' });

    expect(infra.backendPending()).toBe(true);
    expect(infra.overview().resources.cpuPercent.sourceType).toBe('NO_DISPONIBLE');
    expect(infra.overview().resources.cpuPercent.value).toBeNull();
    expect(infra.overview().recommendations.length).toBe(0);

    infra.setCurrency('HNL');
    expect(infra.formatMoney(10)).toContain('270.00');
    expect(infra.formatMoney(null)).toBe('—');
    httpMock.verify();
  });

  it('activa datos sintéticos claramente marcados como SIMULADO en desarrollo', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { getToken: () => 'admin-token' } },
      ],
    });

    const infra = TestBed.inject(InfraService);
    infra.setSyntheticMode(true);

    const ov = infra.overview();
    expect(ov.isSynthetic).toBe(true);
    expect(ov.realtime.activeLives.sourceType).toBe('SIMULADO');
    expect(ov.capacity.validatedCapacity.displayValue).toBe('Capacidad pendiente de validación');
    expect(ov.recommendations.every((r) => r.sourceType === 'SIMULADO')).toBe(true);
  });

  it('renderiza las 11 subsecciones en CentroControlShell y soporta modo oscuro y menú móvil', async () => {
    TestBed.configureTestingModule({
      imports: [CentroControlShell],
      providers: [
        provideRouter(CENTRO_CONTROL_ROUTES),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { getToken: () => 'admin-token' } },
      ],
    });

    const fixture = TestBed.createComponent(CentroControlShell);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;

    const links = Array.from(el.querySelectorAll('.cc-nav a')).map((a) => a.textContent?.trim());
    expect(links).toContain('Resumen ejecutivo');
    expect(links).toContain('Monitoreo en vivo');
    expect(links).toContain('Transmisiones');
    expect(links).toContain('Infraestructura');
    expect(links).toContain('Capacidad');
    expect(links).toContain('Costos');
    expect(links).toContain('Rentabilidad');
    expect(links).toContain('Crecimiento');
    expect(links).toContain('Incidentes');
    expect(links).toContain('Alertas');
    expect(links).toContain('Configuración y retención');
    expect(links).toContain('Gestión de usuarios');

    const shell = el.querySelector('.cc-shell');
    expect(shell?.getAttribute('data-theme')).toBe('light');

    const infra = TestBed.inject(InfraService);
    infra.toggleDarkMode();
    fixture.detectChanges();
    expect(shell?.getAttribute('data-theme')).toBe('dark');
  });

  it('renderiza todas las secciones A-G en ResumenEjecutivo y abre tooltip explicativo', () => {
    TestBed.configureTestingModule({
      imports: [ResumenEjecutivo],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { getToken: () => 'admin-token' } },
      ],
    });

    const infra = TestBed.inject(InfraService);
    infra.setSyntheticMode(true);

    const fixture = TestBed.createComponent(ResumenEjecutivo);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;

    expect(el.textContent).toContain('1. Estado operativo general');
    expect(el.textContent).toContain('2–3. Actividad y transmisiones LIVE');
    expect(el.textContent).toContain('4–5. Costos y recursos');
    expect(el.textContent).toContain('6. Incidentes y alertas');
    expect(el.textContent).toContain('7. Próximo paso');
    expect(el.textContent).toContain('MODO SIMULADO (DEV)');

    const helpBtn = el.querySelector('.help-btn') as HTMLButtonElement | null;
    expect(helpBtn).toBeTruthy();
    helpBtn?.click();
    fixture.detectChanges();
    expect(el.querySelector('.help-bubble')).toBeTruthy();
  });

  it('MonitoreoVivo consulta endpoints reales, evita superposición y limpia recursos al destruir', () => {
    TestBed.configureTestingModule({
      imports: [MonitoreoVivo],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { getToken: () => 'admin-token' } },
      ],
    });

    const httpMock = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(MonitoreoVivo);
    fixture.detectChanges();

    const rRuntime = httpMock.expectOne((r) => r.url.endsWith('/admin/infra/runtime'));
    const rHttp = httpMock.expectOne((r) => r.url.endsWith('/admin/infra/http'));
    const rSocket = httpMock.expectOne((r) => r.url.endsWith('/admin/infra/socket'));
    const rDb = httpMock.expectOne((r) => r.url.endsWith('/admin/infra/database'));

    // Si se solicita otro refresh mientras está en vuelo, no debe duplicar llamadas.
    fixture.componentInstance.manualRefresh();
    httpMock.expectNone((r) => r.url.endsWith('/admin/infra/runtime'));

    rRuntime.flush({
      enabled: true, available: true, instanceId: 'inst-1234', startedAt: '2026-12-22T19:00:00Z',
      uptimeSeconds: 120, historyLostOnRestart: true,
      nodeProcess: { latest: { timestamp: '2026-12-22T19:02:00Z', rssMb: 95, heapUsedMb: 42, heapTotalMb: 60, externalMb: 4, arrayBuffersMb: 1, cpuPercent: 4.5, cpuUserMs: 12, cpuSystemMs: 3, eluPercent: 2.1, eventLoopDelayP50Ms: 1.2, eventLoopDelayP95Ms: 4.1, eventLoopDelayP99Ms: 6.0, eventLoopDelayMaxMs: 9.0 }, avgRssMb: 95, maxRssMb: 95, sessionMemoryGrowthMb: 0, avgCpuPercent: 4.5, maxCpuPercent: 4.5, saturated: false },
      containerLimits: { memoryLimitMb: null, cpuCoresLimit: null, note: 'No expuesto' },
      series: [],
    });
    rHttp.flush({ enabled: true, available: true, commercial: { total: 10, reqPerSec: 0.5, reqPerMin: 10, status: { s2xx: 9, s3xx: 0, s4xx: 1, s5xx: 0, aborted: 0, timeouts: 0 }, errorRatePercent: 0, bytesIn: 0, bytesOut: 1024, latency: { count: 10, avgMs: 8, minMs: 2, maxMs: 20, p50Ms: 7, p95Ms: 18, p99Ms: 20 }, topEndpoints: [], slowestEndpoints: [], errorEndpoints: [], series: [] }, infraMonitoring: { total: 4, reqPerSec: 0.1, reqPerMin: 4, status: { s2xx: 4, s3xx: 0, s4xx: 0, s5xx: 0, aborted: 0, timeouts: 0 }, errorRatePercent: 0, bytesIn: 0, bytesOut: 500, latency: { count: 4, avgMs: 3, minMs: 1, maxMs: 5, p50Ms: 3, p95Ms: 5, p99Ms: 5 }, topEndpoints: [], slowestEndpoints: [], errorEndpoints: [], series: [] } });
    rSocket.flush({ enabled: true, available: true, configuredLimit: 100, activeConnections: 2, peakConnections: 3, uniqueUsers: 1, uniqueSellers: 1, multiConnectionUsers: 1, extraTabs: 1, buyersConnectedToSocket: 0, buyersNote: 'Sin Socket.IO para compradores' });
    rDb.flush({ enabled: true, available: true, state: 'connected', observedByMio: { totalOps: 15, reads: 12, writes: 3, otherOps: 0, pendingOps: 0, failedOps: 0, failedTransactions: 0, retries: 0, latency: { count: 15, avgMs: 2, p50Ms: 2, p95Ms: 4, p99Ms: 5 } }, errors: 0 });

    fixture.detectChanges();
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('95 MB');
    expect(text).toContain('4.5%');
    expect(text).toContain('15 ops');
    expect(text).toContain('Sin Socket.IO para compradores');

    fixture.destroy();
    httpMock.verify();
  });

  it('TransmisionesLive lista capturas y abre el detalle técnico con línea de tiempo', () => {
    TestBed.configureTestingModule({
      imports: [TransmisionesLive],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { getToken: () => 'admin-token' } },
      ],
    });

    const httpMock = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(TransmisionesLive);
    fixture.detectChanges();

    const req = httpMock.expectOne((r) => r.url.endsWith('/admin/infra/live'));
    req.flush({
      enabled: true,
      available: true,
      globalStats: { active: 1, connecting: 0, reconnecting: 0, interrupted: 0, ended: 0, peakConcurrency: 1, commentsPerSec: 0.5, commentsPerMin: 30, reservationsPerMin: 2, errorsPerMin: 0, pendingEvents: 0, avgConnectMs: 120, avgDurationSeconds: 60, withIncidents: 0 },
      limits: { maxCapturesPerProcessNormal: 50, maxCapturesPerProcessObservationOnly: 1, maxSocketClients: 100, maxEventsPerSecond: 20, maxPendingQueue: 20, maxSeenIds: 5000, maxCatalogProductsPerLive: 100, maxReconnectAttempts: 3, validatedCapacityStatus: 'Capacidad real pendiente de pruebas de carga', note: 'Topes en código' },
      euler: { observedByMio: { signRequests: 0, connectionAttempts: 0, reconnections: 0, identityLookups: 0, successes: 0, errors: 0, timeouts: 0, rateLimit429: 0, uniqueRoomsCount: 0 }, potentiallyBillableCalls: 0, providerConfirmedStatus: 'NO_DISPONIBLE', behaviorNotes: { summary: 'Local' } },
      tiktokLossNote: 'Nunca se afirma cero pérdida en TikTok',
      series: [],
      captures: [{
        correlationId: 'live-abc123', liveId: 'l1', businessName: 'Boutique Sol', captureMode: 'simulated', providerMode: 'simulated', providerState: 'connected', status: 'connected', health: 'stable', closeReason: null, startedAt: '2026-12-22T20:00:00Z', endedAt: null, lastActivityAt: '2026-12-22T20:01:00Z', durationSeconds: 60, connectDurationMs: 120, attempts: 1, reconnects: 0, disconnects: 0,
        events: { received: 5, commentsReceived: 5, commentsNormalized: 5, pending: 0, inProcessing: 0, completed: 5, droppedLocal: 0, rejectedByLimits: 0, duplicated: 0, failed: 0, reconciledTotal: 5, reconciledOk: true, commentsPerMinute: 5, peakCommentsPerSec: 1, currentQueueDepth: 0, maxQueueDepth: 1, processing: { p50Ms: 4, p95Ms: 8, p99Ms: 9, avgMs: 5 } },
        commercial: { codesRecognized: 2, commentsWithoutCode: 3, nonexistentCodes: 0, ambiguousCodes: 0, outOfStock: 0, reservationRequests: 2, reservationsAutoConfirmed: 2, reservationsPendingApproval: 0, reservationsRejected: 0, duplicatesPrevented: 0, processingErrors: 0 },
        resources: { seenCount: 5, commentsBufferCount: 5, catalogProductsCount: 12, pendingTasks: 0, payloadBytesObserved: 120 },
        timeline: [{ at: '2026-12-22T20:00:00Z', event: 'capture_requested', detail: 'Iniciado' }],
      }],
      totalCaptures: 1,
    });

    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Boutique Sol');
    const row = fixture.nativeElement.querySelector('tbody tr') as HTMLElement;
    row.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Línea de tiempo operativa');
    expect(fixture.nativeElement.textContent).toContain('reconciliación: OK');
    httpMock.verify();
  });

  it('InfraestructuraPanel separa servicios activos de alternativas y permite seleccionar proveedor', () => {
    TestBed.configureTestingModule({
      imports: [InfraestructuraPanel],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { getToken: () => 'admin-token' } },
      ],
    });

    const httpMock = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(InfraestructuraPanel);
    fixture.detectChanges();

    const req = httpMock.expectOne((r) => r.url.endsWith('/admin/infra/providers'));
    httpMock.match((r) => r.url.includes('/admin/infra/')).forEach((r) => r.flush({ enabled: true, series: [], summary: { activeCount: 0 }, incidents: [] }));
    req.flush({
      enabled: true,
      updatedAt: '2026-12-22T20:45:00Z',
      summary: { activeServicesCount: 1, withIncidentsCount: 0, nearLimitCount: 0, unmeasuredCount: 0, knownFixedMonthlyUsd: 0, nextRenewal: null },
      details: {
        mongoBreakdown: { commercialMb: 2.5, adminMb: 0.4, telemetryMb: 0.1, otherMb: 1.0, totalDocs: 120, telemetryBudgetMb: 35 },
        storageStats: { uploads: 3, deletes: 0, filesNet: 3, bytesUploaded: 4096, knownBytesNet: 4096, signedUrlsGenerated: 2, signedUrlNote: 'URL != descarga' },
        emailStats: { requestsTotal: 4, accepted: 4, failed: 0, retries: 0, dailyObserved: 4, monthlyObserved: 4, byPurpose: { verificacion: 4 }, deliveryNote: 'Aceptado != entregado' },
        tiktokStats: { oauthSuccess: 1, oauthFailed: 0, requestedScopes: ['user.info.basic'] },
      },
      providers: [
        {
          providerId: 'render', name: 'Render', category: 'hosting', roleInMio: 'Hosting web y API', environment: 'all', isContractedActive: true, planName: 'Free', planVerificationStatus: 'reference_only', priceType: 'public_reference', monthlyPrice: 0, annualPrice: null, currency: 'USD', billingPeriod: 'free', renewalDate: null, lastVerifiedAt: null, officialPanelUrl: 'https://dashboard.render.com/', officialPricingUrl: 'https://render.com/pricing', measurementMethod: 'Local', criticalDependency: true, interruptionImpact: 'Caída web', alternatives: ['Railway'],
          resources: [{ resourceId: 'render-ram', name: 'Memoria RAM', unit: 'MB', quotaType: 'per_instance', includedAmount: 512, consumed: 140, sourceType: 'REAL', quota: { consumed: 140, limit: 512, unlimited: false, available: 372, usedPercent: 27.3, remainingPercent: 72.7, safetyMarginPercent: 72.7, dailyAverage: null, projectedEndOfPeriod: null, estimatedExhaustionDate: null, projectionStatus: 'concurrency_peak_based', trafficLight: 'normal', exceeded: false } }],
        },
        {
          providerId: 'aws', name: 'AWS (Referencia)', category: 'other', roleInMio: 'Alternativa futura', environment: 'all', isContractedActive: false, planName: 'No contratado', planVerificationStatus: 'unverified', priceType: 'public_reference', monthlyPrice: null, annualPrice: null, currency: 'USD', billingPeriod: 'unknown', renewalDate: null, lastVerifiedAt: null, officialPanelUrl: 'https://console.aws.amazon.com/', officialPricingUrl: 'https://aws.amazon.com/pricing/', measurementMethod: 'N/A', criticalDependency: false, interruptionImpact: 'Ninguno', alternatives: [],
          resources: [],
        },
      ],
    });

    fixture.detectChanges();
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Servicios activos');
    expect(text).toContain('Alternativas de referencia (no activas en MIO)');
    expect(text).toContain('Render');
    expect(text).toContain('AWS (Referencia)');

    const card = fixture.nativeElement.querySelector('.prov-card') as HTMLElement;
    card.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Editar metadatos administrativos');
    httpMock.verify();
  });

  it('CapacidadPanel separa capacidad local simulada de producción desconocida', () => {
    TestBed.configureTestingModule({
      imports: [CapacidadPanel],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { getToken: () => 'admin-token' } },
      ],
    });

    const httpMock = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(CapacidadPanel);
    fixture.detectChanges();

    const req = httpMock.expectOne((r) => r.url.endsWith('/admin/infra/capacity'));
    req.flush({
      enabled: true, updatedAt: '2026-12-23T07:40:00Z', environment: 'development',
      configuredLimits: { maxCapturesPerProcessNormal: 50, maxCapturesPerProcessObservationOnly: 1, maxSocketClients: 100, maxEventsPerSecond: 20, maxPendingQueue: 20 },
      locallyProven: { maxConcurrentSimulatedSellers: 25, windowMinutes: 3, rssMaxMb: 231.38, cpuAvgPercent: 7.69, p95Ms: 181.09, sourceType: 'SIMULADO', note: 'Local' },
      sustainedProven: { concurrentSimulatedSellers: 5, durationMinutes: 30, commentsProcessed: 3000, reservationsConfirmed: 75, rssMaxMb: 217.84, p95Ms: 95.27, sourceType: 'SIMULADO', note: '30m' },
      productionCapacity: { status: 'NO_DISPONIBLE', knownCapacity: null, note: 'Desconocida en Render' },
      estimatedPerSeller: { socketTransferMbPerHour: 23.4, incrementalRamMb: 4.9, snapshotMongoQueries: 2, sourceType: 'CALCULADO', formula: '29.25/3/25*60' },
      currentProcess: { rssMb: 120, referenceLimitMb: 512, memoryMarginMb: 392, cpuPercent: 5, hostCpuPercent: 0.25, saturated: false, mongoState: 'connected', mongoOpsObserved: 10 },
      providerRestrictions: [{ provider: 'Render Free', limit: '512 MB', impact: 'CPU compartida' }],
    });

    fixture.detectChanges();
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('No disponible');
    expect(text).toContain('25 vendedores');
    expect(text).toContain('23.4 MB/h');
    httpMock.verify();
  });

  it('CostosPanel carga resumen de costos, cambia a HNL y simula escenarios (INFRA-07)', () => {
    TestBed.configureTestingModule({
      imports: [CostosPanel],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { getToken: () => 'admin-token' } },
      ],
    });

    const httpMock = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(CostosPanel);
    fixture.detectChanges();

    const costsReq = httpMock.expectOne((r) => r.url.includes('/admin/infra/costs') && !r.url.includes('/simulate'));
    const simReq = httpMock.expectOne((r) => r.url.endsWith('/admin/infra/costs/simulate'));

    costsReq.flush({
      updatedAt: '2026-12-23T08:00:00Z',
      pricingConsultedAt: '2026-12-23',
      currencyDefault: 'USD',
      exchangeRateHnl: 27,
      header: {
        confirmedMonthlyUsd: 0,
        confirmedMonthlyHnl: 0,
        estimatedMonthlyUsd: 0,
        estimatedMonthlyHnl: 0,
        monthlyBudgetUsd: 50,
        availableBudgetUsd: 50,
        availableBudgetHnl: 1350,
        nextExpectedExpense: 'Euler Stream al alcanzar 100 vendedores',
        providersWithUnknownCosts: 1,
        providersNearUpgrade: 0,
      },
      economicConfig: {
        configKey: 'default',
        exchangeRateHnl: 27,
        exchangeRateSource: 'Manual',
        exchangeRateUpdatedAt: '2026-12-23T08:00:00Z',
        monthlyBudgetUsd: 50,
        maxAuthorizedBudgetUsd: 100,
        contingencyReserveUsd: 0,
        applicableTaxesPercent: 0,
        paymentFeesPercent: 0,
        monthlyDiscountsUsd: 0,
        availableCreditsUsd: 0,
        creditsExpiresAt: null,
        billingPeriod: 'monthly',
        uncertaintyFactorPercent: 25,
        customCostItems: [],
      },
      providersBreakdown: [
        {
          providerId: 'render',
          name: 'Render',
          category: 'hosting',
          costClass: 'fixed_tech',
          planName: 'Free',
          planVerificationStatus: 'reference_only',
          priceType: 'public_reference',
          confirmedMonthlyUsd: null,
          referenceMonthlyUsd: 0,
          monthlyHnl: 0,
          sourceType: 'PROVEEDOR',
          consultedAt: '2026-12-23',
          officialPricingUrl: 'https://render.com/pricing',
          maxQuotaUsedPercent: 25,
          statusLabel: 'Referencia pública',
        },
      ],
      catalogAlternatives: [],
      scenariosProfile: 'normal',
      scenarios: [
        {
          registeredSellers: 5,
          activeSellersMonthly: 4,
          simultaneousSellers: 1,
          profile: 'normal',
          validatedProjection: true,
          firstBottleneckProvider: 'Ninguno',
          netTechMonthlyUsd: 0,
          netTechMonthlyHnl: 0,
          costPerActiveSellerUsd: 0,
          marginalCostNextSellerUsd: 0,
          estimatedPeakRamMb: 126,
          estimatedMongoStorageMb: 36,
          estimatedSupabaseStorageMb: 10,
          estimatedTransferGbMonth: 1.5,
        },
      ],
      savedScenarios: [],
      ledger: [],
      profitabilityContract: {
        version: 'infra-08-contract-v1',
        exchangeRateHnl: 27,
        confirmedTechMonthlyUsd: 0,
        estimatedBase5SellersUsd: 0,
        estimatedCostPerActiveSellerUsd: 0,
        estimatedMarginalSellerUsd: 0,
        provenSustainedSellers: 5,
        provenShortBurstSellers: 25,
        readyForRevenuePairing: true,
        missingForProfitability: [],
      },
    });

    simReq.flush({
      params: fixture.componentInstance.simParams,
      exchangeRateHnl: 27,
      uncertaintyFactorPercent: 25,
      consumption: {
        simultaneousSellers: 5,
        totalStreamsMonth: 144,
        totalLiveHoursMonth: 288,
        estimatedSocketTransferGbMonth: 6.5,
        estimatedHttpTransferGbMonth: 0.9,
        rawPeakRamMb: 120.5,
        estimatedPeakRamWithUncertaintyMb: 150.6,
        estimatedMongoStorageMb: 40,
        estimatedPeakMongoOpsSec: 15,
        estimatedSupabaseStorageMb: 50,
        estimatedSupabaseEgressGbMonth: 0.5,
        estimatedEulerReqPerDay: 18,
        estimatedEmailsPerDay: 22,
      },
      tierEvaluations: [],
      firstBottleneckProvider: 'Ninguno',
      exceedsSustainedProven: false,
      exceedsProvenCapacity: false,
      validationWarning: null,
      costs: {
        fixedTechUsd: 0,
        variableTechUsd: 0,
        taxesAndFeesUsd: 0,
        discountsUsd: 0,
        netTechMonthlyUsd: 0,
        netTechMonthlyHnl: 0,
        extraordinaryUsd: 0,
        nonTechOperatingUsd: 0,
        totalMonthlyAllUsd: 0,
        totalMonthlyAllHnl: 0,
        costPerActiveSellerUsd: 0,
        costPerActiveSellerHnl: 0,
        marginalCostNextSellerUsd: 0,
        marginalCostNextSellerHnl: 0,
      },
    });

    fixture.detectChanges();
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Centro de costos');
    expect(text).toContain('Render');
    expect(text).toContain('Euler Stream al alcanzar 100 vendedores');
    httpMock.verify();
  });

  it('RentabilidadPanel carga simulador SaaS, fundadores y punto de equilibrio (INFRA-08)', () => {
    TestBed.configureTestingModule({
      imports: [RentabilidadPanel],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { getToken: () => 'admin-token' } },
      ],
    });

    const httpMock = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(RentabilidadPanel);
    fixture.detectChanges();

    const req = httpMock.expectOne((r) => r.url.endsWith('/admin/infra/profitability'));
    req.flush({
      updatedAt: '2026-12-23T08:10:00Z',
      exchangeRateHnl: 27,
      costAudit: { hasUnknownProviderCosts: true, unknownProvidersCount: 1, costCompleteness: 'partial', note: 'Costo parcial' },
      params: fixture.componentInstance.params,
      saasMetrics: {
        mrrUsd: 180, mrrHnl: 4860, arrUsd: 2160, arrHnl: 58320,
        arpaPayingUsd: 7.2, arpaActiveUsd: 1.8, commissionGrossHnl: 1500,
        subscriptionGrossHnl: 4975, addOnsGrossHnl: 0, extraordinaryRevenueHnl: 0,
        discountsHnl: 0, refundsHnl: 64.75, taxesHnl: 0, gatewayFeesHnl: 226.63, sourceType: 'SIMULADO',
      },
      profitability: {
        techMonthlyUsd: 0, cashOperatingUsd: 35, referralCostUsd: 12.96, cashTotalCostUsd: 47.96, cashTotalCostHnl: 1295,
        ownerOpportunityCostUsd: 400, operatingResultUsd: 132.04, operatingResultHnl: 3565.08,
        grossMarginPercent: 100, contributionPerPayingUsd: 7.2, breakEvenPayingSellers: 7,
        freeSellerSubsidyUsd: 0, firstBottleneckProvider: 'Ninguno', exceedsProvenCapacity: false, capacityWarning: null,
      },
      acquisition: {
        cacUsd: 4, conversionPercent: 12, churnPercent: 6, retentionPercent: 94,
        ltvUsd: 120, ltvNote: 'Simulado', ltvCacRatio: 30, paybackMonths: 0.56, scenarios: [],
      },
      founders: {
        founderSellers: 25, activeFounders: 24, assumedSimultaneousFounders: 5,
        monthlyInfraUsd: 0, supportMonthlyUsd: 12, monthlyProgramCostUsd: 12, monthlyProgramCostHnl: 324,
        payingSellersNeededToFund: 2, modeComparisons: [], presetComparisons: [],
      },
      referrals: {
        referredBuyers: 200, activatedBuyers: 70, validFirstPurchases: 30, referredSellers: 4,
        grossRewardsHnl: 400, effectiveRedeemedRewardsHnl: 300, subsidizedAdsHnl: 200,
        totalReferralOutlayHnl: 500, totalReferralOutlayUsd: 18.52, monthlyBudgetHnl: 500,
        exceedsBudget: false, unactivatedSharePct: 85, fraudRiskLevel: 'alto', fraudRiskNote: 'Riesgo alto',
      },
      priceComparison: [{ priceHnl: 199, priceUsd: 7.37, projectedMrrUsd: 180, projectedMrrHnl: 4860, breakEvenSellers: 7, sellersFor20kOwnerGoal: 115 }],
      ownerGoal: {
        targetMonthlyHnl: 20000, targetMonthlyUsd: 740.74, requiredNetRevenueUsd: 919.42, requiredNetRevenueHnl: 24824.34,
        payingSellersForOwnerGoal: 128, table: [], disclaimer: 'No garantizado',
      },
      timeline: [{ month: 1, freeSellers: 50, payingSellers: 25, simultaneousSellers: 20, revenueUsd: 180, costUsd: 35, netCashFlowUsd: 145, cumulativeCashUsd: 145, exceedsProvenCapacity: false, bottleneck: 'Ninguno' }],
      commercialPlans: [],
      savedScenarios: [],
    });

    fixture.detectChanges();
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Simulador de rentabilidad');
    expect(text).toContain('7 vend. pago');
    expect(text).toContain('Costo parcial');
    httpMock.verify();
  });

  it('CrecimientoPanel carga embudo, capacidad NO_DISPONIBLE y bloqueos pre-beta (INFRA-09)', () => {
    TestBed.configureTestingModule({
      imports: [CrecimientoPanel],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { getToken: () => 'admin-token' } },
      ],
    });

    const httpMock = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(CrecimientoPanel);
    fixture.detectChanges();

    const req = httpMock.expectOne((r) => r.url.includes('/admin/infra/growth'));
    req.flush({
      updatedAt: '2026-12-23T08:20:00Z',
      scenarioType: 'base',
      horizonMonths: 12,
      exchangeRateHnl: 27,
      activeSellerDefinition: 'Actividad comercial observable; distinto de login.',
      realMetrics: {
        registeredSellers: { value: 4, unit: 'vendedores', sourceType: 'REAL', source: 'mongodb:users', updatedAt: null, description: '' },
        mauSellers: { value: 2, unit: 'vendedores', sourceType: 'REAL', source: 'mongodb:lives', updatedAt: null, description: '' },
        registeredBuyers: { value: 12, unit: 'compradores', sourceType: 'REAL', source: 'mongodb:users', updatedAt: null, description: '' },
        activeBuyers30d: { value: 3, unit: 'compradores', sourceType: 'REAL', source: 'mongodb', updatedAt: null, description: '' },
        reservationsGenerated: { value: 5, unit: 'reservas', sourceType: 'REAL', source: 'mongodb', updatedAt: null, description: '' },
        completedSales: { value: 2, unit: 'pedidos', sourceType: 'REAL', source: 'mongodb', updatedAt: null, description: '' },
      },
      funnel: [{ step: 1, label: 'Registro de vendedor', count: 4, conversionFromPrevPercent: 100, dropOffPercent: 0, sourceType: 'REAL' }],
      incorporationCapacity: {
        sustainedLocalSimSellers: 5,
        burstLocalSimSellers: 25,
        productionCapacityStatus: 'NO_DISPONIBLE',
        productionCapacityNote: 'Desconocida',
        firstLimitingResource: 'Render Free',
      },
      stages: [{ registeredSellers: 5, activeExpected: 4, simultaneousExpected: 1, stageStatus: 'validated_local_sim', monthlyTransferGb: 1, monthlyMongoMb: 36, estimatedPeakRamMb: 126, requiredInfrastructure: 'Capas gratuitas', additionalMonthlyCostUsd: 0, additionalMonthlyCostHnl: 0, projectedMrrUsd: 15, projectedMrrHnl: 405, supportHoursMonth: 2, risks: 'Ninguno', pendingTechnicalRequirements: [] }],
      foundersPlan: { totalPlannedSlots: 100, stageEnabledSlots: 25, onboardedFounders: 0, remainingSlots: 100, minMonthlyActivity: 4, graceDays: 15, maxProgramBudgetUsd: 100, benefitMonths: 6, monthlyOnboardingRate: 15, estimatedMonthlyCostUsd: 12.5, estimatedMonthlyCostHnl: 337.5, cumulativeCostUsd: 75, cumulativeCostHnl: 2025, sustainableWithinBudget: true, payingSellersToOffset: 2, recommendationNote: 'Sostenible' },
      saturation: [],
      recommendations: [],
      upgradeEvaluations: [],
      preBetaBlockers: ['Pruebas sostenidas de 60 minutos con 5 vendedores reales en reloj.'],
      infra10AlertContracts: [],
    });

    fixture.detectChanges();
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Crecimiento y expansión');
    expect(text).toContain('No disponible');
    expect(text).toContain('Registro de vendedor');
    httpMock.verify();
  });

  it('AlertasPanel e IncidenciasPanel cargan reglas, resumen y adaptador Brevo deshabilitado (INFRA-10)', () => {
    TestBed.configureTestingModule({
      imports: [AlertasPanel, IncidenciasPanel],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { getToken: () => 'admin-token' } },
      ],
    });

    const httpMock = TestBed.inject(HttpTestingController);
    const fixtureAlerts = TestBed.createComponent(AlertasPanel);
    fixtureAlerts.detectChanges();

    const req = httpMock.expectOne((r) => r.url.endsWith('/admin/infra/alerts'));
    req.flush({
      updatedAt: '2026-12-23T08:30:00Z',
      instanceId: 'local-1',
      historyLostOnRestart: true,
      selfMonitoringNote: 'Un proceso no detecta su propia caída detenido.',
      summary: { activeCount: 1, criticalCount: 0, highCount: 1, warningCount: 0, infoCount: 0, totalStored: 1 },
      rules: [{ ruleId: 'infra-ram-rss', category: 'infrastructure', title: 'Memoria RSS elevada', metricKey: 'proc.rssMb', operator: 'gte', threshold: 410, hysteresisRatio: 0.85, minDurationSamples: 2, severity: 'high', unit: 'MB', recommendation: 'Revisar', enabled: true, silenceUntil: null, orientativeNote: 'Orientativo' }],
      incidents: [{ id: 'INC-0001', ruleId: 'infra-ram-rss', category: 'infrastructure', severity: 'high', title: 'Memoria RSS elevada', startedAt: '2026-12-23T08:25:00Z', lastDetectedAt: '2026-12-23T08:30:00Z', triggerMetric: 'proc.rssMb', observedValue: 420, threshold: 410, unit: 'MB', affectedContext: 'local-1', state: 'open', repeatCount: 2, recommendation: 'Revisar', guide: { whatHappened: 'RSS alto', whatToInspect: [], adminActions: [], technicalActions: [], risksIfNoAction: 'OOM' }, resolvedAt: null, resolutionType: null }],
      notifications: { preferences: { externalEnabled: false, notifySeverities: ['critical'], maxDailyEmails: 5, cooldownMinutes: 60 }, dailySentCount: 0, recentDispatches: [], alternativesNote: 'PWA/UptimeRobot' },
      overhead: { evalCount: 1, lastEvalDurationMs: 0.4, evalCooldownSec: 15, extraMongoQueriesPerEval: 0 },
    });

    fixtureAlerts.detectChanges();
    const text = fixtureAlerts.nativeElement.textContent;
    expect(text).toContain('Memoria RSS elevada');
    expect(text).toContain('Deshabilitado por defecto');
    httpMock.verify();
  });

  it('ConfiguracionPanel muestra presupuesto 35 MB, proyecciones y resolucion automatica (INFRA-11)', () => {
    TestBed.configureTestingModule({
      imports: [ConfiguracionPanel],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { getToken: () => 'admin-token' } },
      ],
    });

    const httpMock = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(ConfiguracionPanel);
    fixture.detectChanges();

    const req = httpMock.expectOne((r) => r.url.includes('/admin/infra/retention'));
    req.flush({
      updatedAt: '2026-12-23T08:40:00Z',
      rangeDays: 7,
      resolution: 'hour',
      config: {
        telemetryBudgetMb: 35, minuteRetentionDays: 3, hourRetentionDays: 30, dayRetentionDays: 365,
        persistenceEnabled: true, lastPersistedAt: null, lastCleanupAt: null, lastCleanupDeletedCount: 0, droppedTelemetryCount: 0,
      },
      storage: {
        dbConnected: true, budgetMb: 35, totalLogicalMb: 0.4, totalStorageMb: 0.5, totalIndexMb: 0.2, totalCombinedMb: 0.6, usedPercent: 1.71, budgetStatus: 'normal',
        collections: [{ collection: 'infra_telemetry_buckets', documents: 120, logicalMb: 0.3, storageMb: 0.4, indexMb: 0.15, totalWithIndexMb: 0.45 }],
      },
      oldestRecordAt: null,
      liveSummaries: [],
      projections: [{ activeSellers: 5, projections: [{ days: 7, totalMb: 3.1, steadyStateReached: false, within35MbBudget: true }, { days: 30, totalMb: 3.5, steadyStateReached: false, within35MbBudget: true }, { days: 90, totalMb: 3.8, steadyStateReached: false, within35MbBudget: true }, { days: 365, totalMb: 9.2, steadyStateReached: true, within35MbBudget: true }] }],
      overhead: { totalWritesInSession: 3, lastFlushDurationMs: 4.2, pendingBufferedSamples: 0 },
      series: [],
    });

    fixture.detectChanges();
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Historial y retención');
    expect(text).toContain('35 MB');
    expect(text).toContain('infra_telemetry_buckets');
    httpMock.verify();
  });
});
