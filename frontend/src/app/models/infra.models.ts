export type DataProvenance =
  | 'REAL'
  | 'PROVEEDOR'
  | 'CALCULADO'
  | 'ESTIMADO'
  | 'SIMULADO'
  | 'MANUAL'
  | 'NO_DISPONIBLE';

export type ConfidenceLevel = 'alta' | 'media' | 'baja' | 'sin_evidencia';

export type InfraPeriod =
  | 'realtime'
  | '15m'
  | '1h'
  | 'today'
  | '7d'
  | '30d'
  | '90d'
  | 'custom';

export type CurrencyCode = 'USD' | 'HNL';

export type HealthStatus = 'healthy' | 'degraded' | 'critical' | 'unknown';

export interface MetricValue<T = number> {
  value: T | null;
  displayValue?: string;
  unit: string;
  sourceType: DataProvenance;
  source: string;
  period: string;
  updatedAt: string | null;
  confidence: ConfidenceLevel;
  formula?: string;
  description: string;
  stale?: boolean;
  deltaPercent?: number | null;
  previousPeriodLabel?: string;
}

export interface ChartPoint {
  label: string;
  value: number | null;
}

export interface RecommendationItem {
  id: string;
  severity: 'info' | 'warning' | 'critical';
  title: string;
  rationale: string;
  metricRef: string;
  sourceType: DataProvenance;
}

export interface ExecutiveOverview {
  environment: 'development' | 'test' | 'production';
  isSynthetic: boolean;
  updatedAt: string | null;
  stale: boolean;
  general: {
    platformHealth: HealthStatus;
    backendStatus: HealthStatus;
    databaseStatus: HealthStatus;
    integrationsStatus: HealthStatus;
    activeIncidents: MetricValue<number>;
    environmentLabel: string;
  };
  realtime: {
    connectedSellers: MetricValue<number>;
    connectedBuyers: MetricValue<number>;
    activeLives: MetricValue<number>;
    commentsPerMinute: MetricValue<number>;
    reservationsGenerated: MetricValue<number>;
    ordersCompleted: MetricValue<number>;
  };
  resources: {
    cpuPercent: MetricValue<number>;
    memoryMb: MetricValue<number>;
    storageMb: MetricValue<number>;
    activeConnections: MetricValue<number>;
    latencyP95Ms: MetricValue<number>;
    errorRatePercent: MetricValue<number>;
  };
  capacity: {
    configuredLimit: MetricValue<number>;
    observedPeak: MetricValue<number>;
    validatedCapacity: MetricValue<number>;
    availableCapacity: MetricValue<number>;
    primaryBottleneck: string;
    operatingMarginPercent: MetricValue<number>;
    validationStatus: string;
  };
  financial: {
    monthlySpendUsd: MetricValue<number>;
    monthlyBudgetUsd: MetricValue<number>;
    monthlyProjectionUsd: MetricValue<number>;
    costPerSellerUsd: MetricValue<number>;
    mioOwnRevenueUsd: MetricValue<number>;
    operatingResultUsd: MetricValue<number>;
    nextPotentialExpense: string;
  };
  growth: {
    registeredSellers: MetricValue<number>;
    activeSellers: MetricValue<number>;
    registeredBuyers: MetricValue<number>;
    newAccounts: MetricValue<number>;
    retentionPercent: MetricValue<number>;
    activityTrend: ChartPoint[];
  };
  series: {
    latencyP95: ChartPoint[];
  };
  recommendations: RecommendationItem[];
}

export interface InfraSubsectionMeta {
  id: string;
  route: string;
  label: string;
  group: 'resumen' | 'operaciones' | 'negocio' | 'administracion';
  readyInPhase: string;
  summary: string;
}

export type RefreshIntervalMs = 5000 | 15000 | 30000 | 60000 | 0;

export interface ProcessSample {
  timestamp: string;
  rssMb: number;
  heapUsedMb: number;
  heapTotalMb: number;
  externalMb: number;
  arrayBuffersMb: number;
  cpuPercent: number;
  cpuUserMs: number;
  cpuSystemMs: number;
  eluPercent: number | null;
  eventLoopDelayP50Ms: number | null;
  eventLoopDelayP95Ms: number | null;
  eventLoopDelayP99Ms: number | null;
  eventLoopDelayMaxMs: number | null;
}

export interface RuntimeSnapshot {
  enabled: boolean;
  available: boolean;
  instanceId?: string;
  startedAt?: string;
  uptimeSeconds?: number;
  environment?: string;
  historyLostOnRestart?: boolean;
  updatedAt?: string;
  nodeProcess?: {
    latest: ProcessSample | null;
    avgRssMb: number | null;
    maxRssMb: number;
    sessionMemoryGrowthMb: number | null;
    avgCpuPercent: number | null;
    maxCpuPercent: number;
    saturated: boolean;
  };
  containerLimits?: {
    memoryLimitMb: number | null;
    cpuCoresLimit: number | null;
    note: string;
  };
  series?: ProcessSample[];
}

export interface HttpScopeSummary {
  total: number;
  reqPerSec: number;
  reqPerMin: number;
  status: { s2xx: number; s3xx: number; s4xx: number; s5xx: number; aborted: number; timeouts: number };
  errorRatePercent: number;
  bytesIn: number;
  bytesOut: number;
  latency: { count: number; avgMs: number | null; minMs: number | null; maxMs: number | null; p50Ms: number | null; p95Ms: number | null; p99Ms: number | null };
  topEndpoints: Array<{ route: string; count: number; avgMs: number; maxMs: number; errors: number }>;
  slowestEndpoints: Array<{ route: string; count: number; avgMs: number; maxMs: number; errors: number }>;
  errorEndpoints: Array<{ route: string; count: number; avgMs: number; maxMs: number; errors: number }>;
  series: Array<{ label: string; count: number; avgMs: number; errors5xx: number }>;
}

export interface HttpSnapshot {
  enabled: boolean;
  available: boolean;
  concurrent?: number;
  commercial?: HttpScopeSummary;
  infraMonitoring?: HttpScopeSummary;
  updatedAt?: string;
}

export interface SocketSnapshot {
  enabled: boolean;
  available: boolean;
  namespaceMounted?: boolean;
  namespace?: string;
  configuredLimit?: number;
  activeConnections?: number;
  peakConnections?: number;
  uniqueUsers?: number;
  uniqueSellers?: number;
  multiConnectionUsers?: number;
  extraTabs?: number;
  buyersConnectedToSocket?: number;
  buyersNote?: string;
  disconnects?: number;
  reconnects?: number;
  rejectedAttempts?: number;
  eventsIn?: number;
  eventsOut?: number;
  bytesIn?: number;
  bytesOut?: number;
  snapshotsGenerated?: number;
  snapshotsReused?: number;
  cacheHitRatePercent?: number | null;
  invalidations?: number;
  emissionsCount?: number;
  updateIntervalMs?: number;
  updatedAt?: string;
}

export interface DatabaseSnapshot {
  enabled: boolean;
  available: boolean;
  state?: 'connected' | 'connecting' | 'disconnected' | 'disconnecting';
  connectedSeconds?: number;
  disconnects?: number;
  reconnects?: number;
  errors?: number;
  observedByMio?: {
    totalOps: number;
    reads: number;
    writes: number;
    otherOps: number;
    pendingOps: number;
    failedOps: number;
    failedTransactions: number;
    retries: number;
    latency: { count: number; avgMs: number | null; p50Ms: number | null; p95Ms: number | null; p99Ms: number | null };
  };
  pool?: { total: number | null; checkedOut: number; cleared: number };
  storage?: { dataSizeMb: number; indexSizeMb: number; storageSizeMb: number; collections: number } | null;
  clusterScopeNote?: string;
  updatedAt?: string;
}

export interface LiveMonitoringBundle {
  runtime: RuntimeSnapshot;
  http: HttpSnapshot;
  socket: SocketSnapshot;
  database: DatabaseSnapshot;
  fetchedAt: string;
}

export interface LiveTimelineEvent {
  at: string;
  event: string;
  detail: string;
}

export interface LiveCaptureItem {
  correlationId: string;
  liveId: string;
  businessName: string;
  captureMode: 'normal' | 'observationOnly' | 'simulated';
  providerMode: 'simulated' | 'controlled' | 'tiktok';
  providerState: string;
  status: string;
  health: string;
  closeReason: string | null;
  startedAt: string;
  endedAt: string | null;
  lastActivityAt: string;
  durationSeconds: number;
  connectDurationMs: number | null;
  attempts: number;
  reconnects: number;
  disconnects: number;
  events: {
    received: number;
    commentsReceived: number;
    commentsNormalized: number;
    pending: number;
    inProcessing: number;
    completed: number;
    droppedLocal: number;
    rejectedByLimits: number;
    duplicated: number;
    failed: number;
    reconciledTotal: number;
    reconciledOk: boolean;
    commentsPerMinute: number;
    peakCommentsPerSec: number;
    currentQueueDepth: number;
    maxQueueDepth: number;
    processing: { p50Ms: number | null; p95Ms: number | null; p99Ms: number | null; avgMs: number | null };
  };
  commercial: {
    codesRecognized: number;
    commentsWithoutCode: number;
    nonexistentCodes: number;
    ambiguousCodes: number;
    outOfStock: number;
    reservationRequests: number;
    reservationsAutoConfirmed: number;
    reservationsPendingApproval: number;
    reservationsRejected: number;
    duplicatesPrevented: number;
    processingErrors: number;
  };
  resources: {
    seenCount: number;
    commentsBufferCount: number;
    catalogProductsCount: number;
    pendingTasks: number;
    payloadBytesObserved: number;
  };
  timeline: LiveTimelineEvent[];
}

export interface LiveSnapshot {
  enabled: boolean;
  available: boolean;
  instanceId?: string;
  updatedAt?: string;
  historyLostOnRestart?: boolean;
  globalStats?: {
    active: number;
    connecting: number;
    reconnecting: number;
    interrupted: number;
    ended: number;
    peakConcurrency: number;
    commentsPerSec: number;
    commentsPerMin: number;
    reservationsPerMin: number;
    errorsPerMin: number;
    pendingEvents: number;
    avgConnectMs: number | null;
    avgDurationSeconds: number | null;
    withIncidents: number;
  };
  limits?: {
    maxCapturesPerProcessNormal: number;
    maxCapturesPerProcessObservationOnly: number;
    maxSocketClients: number;
    maxEventsPerSecond: number;
    maxPendingQueue: number;
    maxSeenIds: number;
    maxCatalogProductsPerLive: number;
    maxReconnectAttempts: number;
    validatedCapacityStatus: string;
    note: string;
  };
  euler?: {
    observedByMio: {
      signRequests: number;
      connectionAttempts: number;
      reconnections: number;
      identityLookups: number;
      successes: number;
      errors: number;
      timeouts: number;
      rateLimit429: number;
      uniqueRoomsCount: number;
    };
    potentiallyBillableCalls: number;
    providerConfirmedStatus: string;
    behaviorNotes: { summary: string };
  };
  tiktokLossNote?: string;
  series?: Array<{
    label: string;
    activeLives: number;
    comments: number;
    reservations: number;
    errors: number;
    reconnects: number;
    dropped: number;
    maxQueueDepth: number;
  }>;
  captures?: LiveCaptureItem[];
  totalCaptures?: number;
}

export type TrafficLightStatus =
  | 'normal'
  | 'attention'
  | 'warning'
  | 'critical'
  | 'exhausted'
  | 'unconfigured'
  | 'unknown_consumption'
  | 'stale_data'
  | 'provider_unavailable'
  | 'no_quota_applicable';

export interface ProviderResourceItem {
  resourceId: string;
  name: string;
  unit: string;
  quotaType: string;
  includedAmount: number | null;
  unlimited?: boolean;
  consumed: number | null;
  sourceType: DataProvenance;
  manualConsumed?: number | null;
  quota: {
    consumed: number | null;
    limit: number | null;
    unlimited: boolean;
    available: number | null;
    usedPercent: number | null;
    remainingPercent: number | null;
    safetyMarginPercent: number | null;
    dailyAverage: number | null;
    projectedEndOfPeriod: number | null;
    estimatedExhaustionDate: string | null;
    projectionStatus: string;
    trafficLight: TrafficLightStatus;
    exceeded: boolean;
  };
}

export interface ProviderInventoryItem {
  providerId: string;
  name: string;
  category: string;
  roleInMio: string;
  environment: string;
  isContractedActive: boolean;
  planName: string;
  planVerificationStatus: string;
  priceType: string;
  monthlyPrice: number | null;
  annualPrice: number | null;
  currency: CurrencyCode;
  billingPeriod: string;
  renewalDate: string | null;
  lastVerifiedAt: string | null;
  officialPanelUrl: string;
  officialPricingUrl: string;
  measurementMethod: string;
  criticalDependency: boolean;
  interruptionImpact: string;
  alternatives: string[];
  adminNotes?: string;
  manualApprovalStatus?: string;
  adapter?: {
    integrationKind: string;
    officialApi: string;
    docsUrl: string;
    obtainableMetrics: string[];
    minPermissions: string;
    recommendedPollFreq: string;
    limitations: string;
  } | null;
  resources: ProviderResourceItem[];
}

export interface ProvidersInventoryResponse {
  enabled: boolean;
  updatedAt: string;
  summary: {
    activeServicesCount: number;
    withIncidentsCount: number;
    nearLimitCount: number;
    unmeasuredCount: number;
    knownFixedMonthlyUsd: number;
    nextRenewal: string | null;
  };
  details: {
    mongoBreakdown: { commercialMb: number; adminMb: number; telemetryMb: number; otherMb: number; totalDocs: number; telemetryBudgetMb: number } | null;
    storageStats: { uploads: number; deletes: number; filesNet: number; bytesUploaded: number; knownBytesNet: number; signedUrlsGenerated: number; signedUrlNote: string };
    emailStats: { requestsTotal: number; accepted: number; failed: number; retries: number; dailyObserved: number; monthlyObserved: number; byPurpose: Record<string, number>; deliveryNote: string };
    tiktokStats: { oauthSuccess: number; oauthFailed: number; requestedScopes: string[] };
  };
  providers: ProviderInventoryItem[];
}

export interface CapacityAssessment {
  enabled: boolean;
  updatedAt: string;
  environment: string;
  configuredLimits: {
    maxCapturesPerProcessNormal: number;
    maxCapturesPerProcessObservationOnly: number;
    maxSocketClients: number;
    maxEventsPerSecond: number;
    maxPendingQueue: number;
  };
  locallyProven: {
    maxConcurrentSimulatedSellers: number;
    windowMinutes: number;
    rssMaxMb: number;
    cpuAvgPercent: number;
    p95Ms: number;
    sourceType: DataProvenance;
    note: string;
  };
  sustainedProven: {
    concurrentSimulatedSellers: number;
    durationMinutes: number;
    commentsProcessed: number;
    reservationsConfirmed: number;
    rssMaxMb: number;
    p95Ms: number;
    sourceType: DataProvenance;
    note: string;
  };
  productionCapacity: {
    status: DataProvenance;
    knownCapacity: number | null;
    note: string;
  };
  estimatedPerSeller: {
    socketTransferMbPerHour: number;
    incrementalRamMb: number;
    snapshotMongoQueries: number;
    sourceType: DataProvenance;
    formula: string;
  };
  currentProcess: {
    rssMb: number | null;
    referenceLimitMb: number;
    memoryMarginMb: number | null;
    cpuPercent: number | null;
    hostCpuPercent: number | null;
    saturated: boolean;
    mongoState: string;
    mongoOpsObserved: number;
  };
  providerRestrictions: Array<{ provider: string; limit: string; impact: string }>;
}

export type CostCategory = 'fixed_tech' | 'variable_tech' | 'extraordinary' | 'non_tech_operating';

export interface EconomicCustomItem {
  itemId: string;
  label: string;
  category: CostCategory;
  subCategory: string;
  amountUsd: number;
  billingPeriod: 'monthly' | 'annual' | 'one_time';
  sourceType: DataProvenance;
  notes: string;
}

export interface EconomicConfig {
  configKey: string;
  exchangeRateHnl: number;
  exchangeRateSource: string;
  exchangeRateUpdatedAt: string;
  monthlyBudgetUsd: number;
  maxAuthorizedBudgetUsd: number;
  contingencyReserveUsd: number;
  applicableTaxesPercent: number;
  paymentFeesPercent: number;
  monthlyDiscountsUsd: number;
  availableCreditsUsd: number;
  creditsExpiresAt: string | null;
  billingPeriod: 'monthly' | 'annual';
  uncertaintyFactorPercent: number;
  customCostItems: EconomicCustomItem[];
}

export interface CostSimulationParams {
  registeredSellers: number;
  activeSellersMonthly: number;
  simultaneousSellers: number;
  registeredBuyers: number;
  activeBuyersMonthly: number;
  simultaneousBuyers: number;
  streamsPerSellerMonth: number;
  hoursPerStream: number;
  activeDaysPerMonth: number;
  commentsPerMinute: number;
  reservationsPerStream: number;
  productsPerSeller: number;
  imagesPerProduct: number;
  avgImageSizeKb: number;
  receiptsPerMonth: number;
  emailsPerMonth: number;
  simultaneousTabsPerSeller: number;
  adminDashboardHoursMonth: number;
}

export interface TierEvaluationItem {
  providerId: string;
  providerName: string;
  currentReferenceTier: string;
  recommendedTier: string;
  nextTierName: string | null;
  nextTierMonthlyUsd: number | null;
  estimatedMonthlyUsd: number;
  incrementalCostUsd: number;
  upgradeRequired: boolean;
  optimizationFirst: boolean;
  triggerReason: string;
  optimizationsBeforeUpgrade: string[];
}

export interface CostSimulationResult {
  params: CostSimulationParams;
  exchangeRateHnl: number;
  uncertaintyFactorPercent: number;
  consumption: {
    simultaneousSellers: number;
    totalStreamsMonth: number;
    totalLiveHoursMonth: number;
    estimatedSocketTransferGbMonth: number;
    estimatedHttpTransferGbMonth: number;
    rawPeakRamMb: number;
    estimatedPeakRamWithUncertaintyMb: number;
    estimatedMongoStorageMb: number;
    estimatedPeakMongoOpsSec: number;
    estimatedSupabaseStorageMb: number;
    estimatedSupabaseEgressGbMonth: number;
    estimatedEulerReqPerDay: number;
    estimatedEmailsPerDay: number;
  };
  tierEvaluations: TierEvaluationItem[];
  firstBottleneckProvider: string;
  exceedsSustainedProven: boolean;
  exceedsProvenCapacity: boolean;
  validationWarning: string | null;
  costs: {
    fixedTechUsd: number;
    variableTechUsd: number;
    taxesAndFeesUsd: number;
    discountsUsd: number;
    netTechMonthlyUsd: number;
    netTechMonthlyHnl: number;
    extraordinaryUsd: number;
    nonTechOperatingUsd: number;
    totalMonthlyAllUsd: number;
    totalMonthlyAllHnl: number;
    costPerActiveSellerUsd: number | null;
    costPerActiveSellerHnl: number | null;
    marginalCostNextSellerUsd: number | null;
    marginalCostNextSellerHnl: number | null;
  };
}

export interface StandardScenarioRow {
  registeredSellers: number;
  activeSellersMonthly: number;
  simultaneousSellers: number;
  profile: string;
  validatedProjection: boolean;
  firstBottleneckProvider: string;
  netTechMonthlyUsd: number;
  netTechMonthlyHnl: number;
  costPerActiveSellerUsd: number | null;
  marginalCostNextSellerUsd: number | null;
  estimatedPeakRamMb: number;
  estimatedMongoStorageMb: number;
  estimatedSupabaseStorageMb: number;
  estimatedTransferGbMonth: number;
}

export interface SavedCostScenario {
  _id: string;
  name: string;
  profile: 'low' | 'normal' | 'high' | 'custom';
  notes: string;
  params: CostSimulationParams;
  resultSnapshot: {
    estimatedMonthlyTotalUsd: number;
    estimatedMonthlyTotalHnl: number;
    firstBottleneckProvider: string;
    exceedsProvenCapacity: boolean;
    exchangeRateUsed: number;
  };
  createdAt: string;
}

export interface EconomicLedgerEntry {
  _id: string;
  entryType: 'manual_invoice' | 'credit_grant' | 'extraordinary_expense' | 'price_snapshot' | 'budget_snapshot';
  periodKey: string;
  providerId: string;
  label: string;
  costClass: string;
  amountOriginal: number;
  currencyOriginal: CurrencyCode;
  exchangeRateAtRecord: number;
  amountUsdLocked: number;
  amountHnlLocked: number;
  sourceType: DataProvenance;
  notes: string;
  recordedAt: string;
}

export interface ProviderCostRow {
  providerId: string;
  name: string;
  category: string;
  costClass: CostCategory;
  planName: string;
  planVerificationStatus: string;
  priceType: string;
  confirmedMonthlyUsd: number | null;
  referenceMonthlyUsd: number | null;
  monthlyHnl: number | null;
  sourceType: DataProvenance;
  consultedAt: string;
  officialPricingUrl: string;
  maxQuotaUsedPercent: number | null;
  statusLabel: string;
}

export interface ProviderAlternativeRow {
  name: string;
  recurringMonthlyUsd: number;
  migrationCostUsd: number;
  complexity: string;
  risks: string;
  dependencies: string;
  extraMaintenance: string;
  potentialSavings: string;
  conditions: string;
  comparisonOnly?: boolean;
}

export interface CostsDashboard {
  updatedAt: string;
  pricingConsultedAt: string;
  currencyDefault: CurrencyCode;
  exchangeRateHnl: number;
  header: {
    hasConfirmedContracts?: boolean;
    confirmedMonthlyUsd: number | null;
    confirmedMonthlyHnl: number | null;
    estimatedMonthlyUsd: number;
    estimatedMonthlyHnl: number;
    monthlyBudgetUsd: number;
    availableBudgetUsd: number | null;
    availableBudgetHnl: number | null;
    nextExpectedExpense: string;
    providersWithUnknownCosts: number;
    providersNearUpgrade: number;
  };
  economicConfig: EconomicConfig;
  providersBreakdown: ProviderCostRow[];
  catalogAlternatives: Array<{
    providerId: string;
    name: string;
    optimizationsBeforeUpgrade: string[];
    alternatives: ProviderAlternativeRow[];
  }>;
  scenariosProfile: 'low' | 'normal' | 'high';
  scenarios: StandardScenarioRow[];
  savedScenarios: SavedCostScenario[];
  ledger: EconomicLedgerEntry[];
  profitabilityContract: {
    version: string;
    exchangeRateHnl: number;
    confirmedTechMonthlyUsd: number;
    estimatedBase5SellersUsd: number;
    estimatedCostPerActiveSellerUsd: number | null;
    estimatedMarginalSellerUsd: number | null;
    provenSustainedSellers: number;
    provenShortBurstSellers: number;
    readyForRevenuePairing: boolean;
    missingForProfitability: string[];
  };
}

export interface CommercialPlanSim {
  planId: string;
  name: string;
  monthlyPriceHnl: number;
  annualPriceHnl: number;
  commissionPercent: number;
  fixedFeePerTxHnl: number;
  maxStreamsMonth: number;
  maxHoursMonth: number;
  maxProducts: number;
  storageMb: number;
  trialDays: number;
  discountPercent: number;
  extraSupportCostUsd: number;
  features: string[];
}

export interface ProfitabilityParams {
  monetizationModel: string;
  registeredSellers: number;
  freeSellers: number;
  payingSellers: number;
  founderSellers: number;
  simultaneousRatioPercent: number;
  avgMonthlyPriceHnl: number;
  annualSharePercent: number;
  annualDiscountPercent: number;
  avgMonthlyGmvPerSellerHnl: number;
  commissionPercent: number;
  fixedFeePerTxHnl: number;
  avgTxPerActiveSellerMonth: number;
  addOnRevenuePerPayingHnl: number;
  extraordinaryRevenueHnl: number;
  promoDiscountPercent: number;
  refundRatePercent: number;
  salesTaxPercent: number;
  paymentGatewayFeePercent: number;
  supportMonthlyUsd: number;
  marketingMonthlyUsd: number;
  adminAccountingMonthlyUsd: number;
  contingencyMonthlyUsd: number;
  ownerHoursPerMonth: number;
  ownerOpportunityHourlyUsd: number;
  ownerTargetMonthlyHnl: number;
  businessReservePercent: number;
  founderBenefitMode: string;
  founderPostDiscountPercent: number;
  founderMinMonthlyStreams: number;
  founderChurnPercent: number;
  founderHoursPerMonth: number;
  founderSupportCostPerSellerUsd: number;
  cacUsd: number;
  freeToPaidConversionPercent: number;
  monthlyChurnPercent: number;
  referralRewardRegisteredBuyerHnl: number;
  referralRewardActiveBuyerHnl: number;
  referralRewardFirstPurchaseHnl: number;
  referralRewardSellerHnl: number;
  referralMonthlyBudgetHnl: number;
  referralReferredBuyersMonth: number;
  referralActivationRatePercent: number;
  referralFirstPurchaseRatePercent: number;
  referralReferredSellersMonth: number;
  referralBalanceUsagePercent: number;
  referralSubsidizedAdsHnl: number;
  newSellersPerMonth: number;
  projectionHorizonMonths: number;
  forceEulerPaid: boolean;
}

export interface SavedProfitabilityScenario {
  _id: string;
  name: string;
  notes: string;
  params: ProfitabilityParams;
  resultSummary: {
    mrrUsd: number;
    totalCostUsd: number;
    operatingResultUsd: number;
    breakEvenPayingSellers: number | null;
    exchangeRateUsed: number;
  };
  createdAt: string;
}

export interface ProfitabilityDashboard {
  updatedAt: string;
  exchangeRateHnl: number;
  costAudit: {
    hasUnknownProviderCosts: boolean;
    unknownProvidersCount: number;
    costCompleteness: 'partial' | 'complete';
    note: string;
  };
  params: ProfitabilityParams;
  saasMetrics: {
    mrrUsd: number;
    mrrHnl: number;
    arrUsd: number;
    arrHnl: number;
    arpaPayingUsd: number;
    arpaActiveUsd: number;
    commissionGrossHnl: number;
    subscriptionGrossHnl: number;
    addOnsGrossHnl: number;
    extraordinaryRevenueHnl: number;
    discountsHnl: number;
    refundsHnl: number;
    taxesHnl: number;
    gatewayFeesHnl: number;
    sourceType: DataProvenance;
  };
  profitability: {
    techMonthlyUsd: number;
    cashOperatingUsd: number;
    referralCostUsd: number;
    cashTotalCostUsd: number;
    cashTotalCostHnl: number;
    ownerOpportunityCostUsd: number;
    operatingResultUsd: number;
    operatingResultHnl: number;
    grossMarginPercent: number | null;
    contributionPerPayingUsd: number;
    breakEvenPayingSellers: number | null;
    freeSellerSubsidyUsd: number;
    firstBottleneckProvider: string;
    exceedsProvenCapacity: boolean;
    capacityWarning: string | null;
  };
  acquisition: {
    cacUsd: number;
    conversionPercent: number;
    churnPercent: number;
    retentionPercent: number;
    ltvUsd: number | null;
    ltvNote: string;
    ltvCacRatio: number | null;
    paybackMonths: number | null;
    scenarios: Array<{ name: string; churnPct: number; conversionPct: number }>;
  };
  founders: {
    founderSellers: number;
    activeFounders: number;
    assumedSimultaneousFounders: number;
    monthlyInfraUsd: number;
    supportMonthlyUsd: number;
    monthlyProgramCostUsd: number;
    monthlyProgramCostHnl: number;
    payingSellersNeededToFund: number;
    modeComparisons: Array<{
      modeId: string;
      label: string;
      freeMonths: number;
      monthlyProgramCostUsd: number;
      cumulative12mCostUsd: number;
      payingSellersNeededToFund: number;
    }>;
    presetComparisons: Array<{
      foundersCount: number;
      activeFounders: number;
      estimatedMonthlyCostUsd: number;
      estimatedMonthlyCostHnl: number;
      payingSellersNeeded: number;
    }>;
  };
  referrals: {
    referredBuyers: number;
    activatedBuyers: number;
    validFirstPurchases: number;
    referredSellers: number;
    grossRewardsHnl: number;
    effectiveRedeemedRewardsHnl: number;
    subsidizedAdsHnl: number;
    totalReferralOutlayHnl: number;
    totalReferralOutlayUsd: number;
    monthlyBudgetHnl: number;
    exceedsBudget: boolean;
    unactivatedSharePct: number;
    fraudRiskLevel: string;
    fraudRiskNote: string;
  };
  priceComparison: Array<{
    priceHnl: number;
    priceUsd: number;
    projectedMrrUsd: number;
    projectedMrrHnl: number;
    breakEvenSellers: number;
    sellersFor20kOwnerGoal: number;
  }>;
  ownerGoal: {
    targetMonthlyHnl: number;
    targetMonthlyUsd: number;
    requiredNetRevenueUsd: number;
    requiredNetRevenueHnl: number;
    payingSellersForOwnerGoal: number | null;
    table: Array<{
      goalHnl: number;
      goalUsd: number;
      requiredNetRevenueUsd: number;
      requiredNetRevenueHnl: number;
      payingSellersNeeded: number | null;
    }>;
    disclaimer: string;
  };
  timeline: Array<{
    month: number;
    freeSellers: number;
    payingSellers: number;
    simultaneousSellers: number;
    revenueUsd: number;
    costUsd: number;
    netCashFlowUsd: number;
    cumulativeCashUsd: number;
    exceedsProvenCapacity: boolean;
    bottleneck: string;
  }>;
  commercialPlans?: CommercialPlanSim[];
  savedScenarios?: SavedProfitabilityScenario[];
}

export interface GrowthMetricItem {
  value: number | null;
  unit: string;
  sourceType: DataProvenance;
  source: string;
  updatedAt: string | null;
  description: string;
}

export interface GrowthFunnelStage {
  step: number;
  label: string;
  count: number;
  conversionFromPrevPercent: number | null;
  dropOffPercent: number | null;
  sourceType: DataProvenance;
}

export interface GrowthStageRow {
  registeredSellers: number;
  activeExpected: number;
  simultaneousExpected: number;
  stageStatus: 'validated_local_sim' | 'estimated' | 'blocked_unvalidated';
  monthlyTransferGb: number;
  monthlyMongoMb: number;
  estimatedPeakRamMb: number;
  requiredInfrastructure: string;
  additionalMonthlyCostUsd: number;
  additionalMonthlyCostHnl: number;
  projectedMrrUsd: number;
  projectedMrrHnl: number;
  supportHoursMonth: number;
  risks: string;
  pendingTechnicalRequirements: string[];
}

export interface FoundersSlotPlan {
  totalPlannedSlots: number;
  stageEnabledSlots: number;
  onboardedFounders: number;
  remainingSlots: number;
  minMonthlyActivity: number;
  graceDays: number;
  maxProgramBudgetUsd: number;
  benefitMonths: number;
  monthlyOnboardingRate: number;
  estimatedMonthlyCostUsd: number;
  estimatedMonthlyCostHnl: number;
  cumulativeCostUsd: number;
  cumulativeCostHnl: number;
  sustainableWithinBudget: boolean;
  payingSellersToOffset: number;
  recommendationNote: string;
}

export interface GrowthDashboard {
  updatedAt: string;
  scenarioType: 'conservative' | 'base' | 'optimistic';
  horizonMonths: number;
  exchangeRateHnl: number;
  activeSellerDefinition: string;
  realMetrics: Record<string, GrowthMetricItem>;
  funnel: GrowthFunnelStage[];
  liveOriginNote?: string | null;
  incorporationCapacity: {
    sustainedLocalSimSellers: number;
    burstLocalSimSellers: number;
    productionCapacityStatus: DataProvenance;
    productionCapacityNote: string;
    firstLimitingResource: string;
  };
  stages: GrowthStageRow[];
  foundersPlan: FoundersSlotPlan;
  saturation: Array<{
    resource: string;
    unit: string;
    limit: number;
    observedTrendAvailable: boolean;
    estimatedExhaustionDate: string;
    confidence: string;
  }>;
  recommendations: Array<{
    id: string;
    action: string;
    reason: string;
    triggerMetric: string;
    evidence: string;
    estimatedCostUsd: number;
    riskIfNoAction: string;
    alternatives: string[];
    confidence: string;
  }>;
  upgradeEvaluations: Array<{
    upgradeName: string;
    additionalMonthlyUsd: number;
    requiredAdditionalRevenueUsd: number;
    payingSellersNeeded: number;
    estimatedAdditionalCapacity: string;
    costPerSellerUsd: number;
    marginImpactPercent: number;
    estimatedPaybackMonths: number;
    comparison: {
      optimizeFirst: string;
      upgradeCurrent: string;
      partialMigrate: string;
      changeProvider: string;
    };
  }>;
  preBetaBlockers: string[];
  infra10AlertContracts: Array<{
    alertType: string;
    label: string;
    sourceModule: string;
    thresholdHint: string;
  }>;
}

export type AlertSeverity = 'info' | 'warning' | 'high' | 'critical';
export type IncidentState = 'open' | 'acknowledged' | 'investigating' | 'resolved';

export interface AlertRuleItem {
  ruleId: string;
  category: 'infrastructure' | 'live' | 'providers' | 'economics';
  title: string;
  metricKey: string;
  operator: 'gte' | 'lte';
  threshold: number;
  hysteresisRatio: number;
  minDurationSamples: number;
  severity: AlertSeverity;
  unit: string;
  recommendation: string;
  enabled: boolean;
  silenceUntil: string | null;
  orientativeNote: string;
}

export interface IncidentGuide {
  whatHappened: string;
  whatToInspect: string[];
  adminActions: string[];
  technicalActions: string[];
  risksIfNoAction: string;
}

export interface InfraIncidentItem {
  id: string;
  ruleId: string;
  category: 'infrastructure' | 'live' | 'providers' | 'economics';
  severity: AlertSeverity;
  title: string;
  startedAt: string;
  lastDetectedAt: string;
  triggerMetric: string;
  observedValue: number;
  threshold: number;
  unit: string;
  affectedContext: string;
  state: IncidentState;
  repeatCount: number;
  recommendation: string;
  guide: IncidentGuide;
  resolvedAt: string | null;
  resolutionType: 'auto_recovered' | 'manual' | null;
}

export interface AlertsDashboard {
  updatedAt: string;
  instanceId: string;
  historyLostOnRestart: boolean;
  selfMonitoringNote: string;
  summary: {
    activeCount: number;
    criticalCount: number;
    highCount: number;
    warningCount: number;
    infoCount: number;
    totalStored: number;
  };
  rules: AlertRuleItem[];
  incidents: InfraIncidentItem[];
  notifications: {
    preferences: {
      externalEnabled: boolean;
      notifySeverities: AlertSeverity[];
      maxDailyEmails: number;
      cooldownMinutes: number;
    };
    dailySentCount: number;
    recentDispatches: Array<{ channel: string; subject: string; timestamp: string; mode: string }>;
    alternativesNote: string;
  };
  overhead: {
    evalCount: number;
    lastEvalDurationMs: number;
    evalCooldownSec: number;
    extraMongoQueriesPerEval: number;
  };
}

export interface RetentionConfig {
  telemetryBudgetMb: number;
  minuteRetentionDays: number;
  hourRetentionDays: number;
  dayRetentionDays: number;
  persistenceEnabled: boolean;
  lastPersistedAt: string | null;
  lastCleanupAt: string | null;
  lastCleanupDeletedCount: number;
  droppedTelemetryCount: number;
}

export interface RetentionDashboard {
  updatedAt: string;
  rangeDays: number;
  resolution: 'minute' | 'hour' | 'day';
  config: RetentionConfig;
  storage: {
    dbConnected: boolean;
    budgetMb: number;
    totalLogicalMb: number | null;
    totalStorageMb: number | null;
    totalIndexMb: number | null;
    totalCombinedMb?: number | null;
    usedPercent: number | null;
    budgetStatus: string;
    collections: Array<{
      collection: string;
      documents: number;
      logicalMb: number;
      storageMb: number;
      indexMb: number;
      totalWithIndexMb: number;
    }>;
  };
  oldestRecordAt: string | null;
  liveSummaries: Array<{
    correlationId: string;
    liveId: string;
    providerMode: string;
    startedAt: string;
    durationSec: number;
    commentsReceived: number;
    reservationsConfirmed: number;
    endCategory: string;
  }>;
  projections: Array<{
    activeSellers: number;
    projections: Array<{
      days: number;
      totalMb: number;
      steadyStateReached: boolean;
      within35MbBudget: boolean;
    }>;
  }>;
  overhead: {
    totalWritesInSession: number;
    lastFlushDurationMs: number;
    pendingBufferedSamples: number;
  };
  series: Array<{
    label: string;
    samples: number;
    avgRssMb: number | null;
    maxRssMb: number | null;
    avgCpuPercent: number | null;
    httpRequests: number;
    interruptedGap: boolean;
  }>;
}
