const config = require('./config');
const { processCollector } = require('./processCollector');
const { httpCollector } = require('./httpCollector');
const { socketCollector } = require('./socketCollector');
const { mongoCollector } = require('./mongoCollector');
const { liveCollector } = require('./liveCollector');
const costService = require('./costService');
const growthService = require('./growthService');
const alertService = require('./alertService');

function metric(value, unit, source, description, opts = {}) {
  const available = value !== null && value !== undefined && (!Number.isNaN(value));
  return {
    value: available ? value : null,
    displayValue: opts.displayValue ?? (available ? undefined : 'Pendiente de instrumentación'),
    unit,
    sourceType: available ? (opts.sourceType || 'REAL') : 'NO_DISPONIBLE',
    source: available ? source : `${source} (no disponible)`,
    period: opts.period || 'realtime',
    updatedAt: opts.updatedAt || new Date().toISOString(),
    confidence: available ? (opts.confidence || 'alta') : 'sin_evidencia',
    scope: opts.scope || 'process',
    instanceId: config.INSTANCE_ID,
    formula: opts.formula,
    description,
  };
}

function unmeasured(description, unit, period, source = 'Pendiente de incremento posterior') {
  return {
    value: null,
    displayValue: 'Pendiente de instrumentación',
    unit,
    sourceType: 'NO_DISPONIBLE',
    source,
    period,
    updatedAt: null,
    confidence: 'sin_evidencia',
    scope: 'platform',
    instanceId: config.INSTANCE_ID,
    description,
  };
}

async function getHealth() {
  const proc = processCollector.snapshot();
  const db = await mongoCollector.snapshot();
  const enabled = config.isEnabled();
  const dbOk = db.state === 'connected';

  return {
    enabled,
    instanceId: config.INSTANCE_ID,
    startedAt: config.STARTED_AT,
    environment: config.environmentName(),
    updatedAt: new Date().toISOString(),
    historyLostOnRestart: true,
    platformHealth: !enabled ? 'unknown' : dbOk && !proc.nodeProcess?.saturated ? 'healthy' : 'degraded',
    backendStatus: enabled ? (proc.nodeProcess?.saturated ? 'degraded' : 'healthy') : 'unknown',
    databaseStatus: dbOk ? 'healthy' : db.state === 'connecting' ? 'degraded' : 'critical',
    integrationsStatus: 'unknown',
  };
}

function getRuntime() {
  const proc = processCollector.snapshot();
  return {
    ...proc,
    environment: config.environmentName(),
    historyLostOnRestart: true,
    updatedAt: new Date().toISOString(),
  };
}

function getHttp() {
  return {
    ...httpCollector.snapshot(),
    environment: config.environmentName(),
    historyLostOnRestart: true,
    updatedAt: new Date().toISOString(),
  };
}

function getSocket() {
  return {
    ...socketCollector.snapshot(),
    environment: config.environmentName(),
    historyLostOnRestart: true,
    updatedAt: new Date().toISOString(),
  };
}

async function getDatabase() {
  return {
    ...(await mongoCollector.snapshot()),
    instanceId: config.INSTANCE_ID,
    environment: config.environmentName(),
    historyLostOnRestart: true,
    updatedAt: new Date().toISOString(),
  };
}

function getLive(filters = {}) {
  return {
    ...liveCollector.snapshot(filters),
    environment: config.environmentName(),
  };
}

function getLiveDetail(correlationId) {
  const snap = liveCollector.snapshot();
  const found = (snap.captures || []).find((c) => c.correlationId === correlationId || c.liveId === correlationId);
  if (!found) {
    throw Object.assign(new Error('Transmisión no encontrada'), { status: 404, mensaje: 'Transmisión no encontrada en el historial reciente' });
  }
  return {
    enabled: snap.enabled,
    instanceId: snap.instanceId,
    limits: snap.limits,
    tiktokLossNote: snap.tiktokLossNote,
    capture: found,
  };
}

async function getCapacity() {
  const proc = processCollector.snapshot();
  const db = await mongoCollector.snapshot();
  const live = liveCollector.snapshot();
  const rssMb = proc.nodeProcess?.latest?.rssMb ?? null;
  const referenceLimitMb = proc.containerLimits?.memoryLimitMb ?? 512;
  const memoryMarginMb = rssMb !== null ? Math.round((referenceLimitMb - rssMb) * 100) / 100 : null;

  return {
    enabled: config.isEnabled(),
    updatedAt: new Date().toISOString(),
    environment: config.environmentName(),
    configuredLimits: live.limits,
    locallyProven: {
      maxConcurrentSimulatedSellers: 25,
      windowMinutes: 30,
      rssMaxMb: 339.87,
      cpuAvgPercent: 16.86,
      p95Ms: 290.54,
      sourceType: 'SIMULADO',
      note: 'Cierre de integración, escenario B. Windows, MongoDB local, RSS en MiB. Sin garantía para Render.',
    },
    sustainedProven: {
      concurrentSimulatedSellers: 5,
      durationMinutes: 60,
      commentsProcessed: 6000,
      reservationsConfirmed: 100,
      rssMaxMb: 221.25,
      p95Ms: 63.83,
      sourceType: 'SIMULADO',
      note: 'Cierre de integración, escenario A. Windows, MongoDB local, RSS en MiB. Ver informe 23.',
    },
    productionCapacity: {
      status: 'NO_DISPONIBLE',
      knownCapacity: null,
      note: 'Capacidad real de producción desconocida. En Render Free la CPU es compartida y observationOnly limita a 1 captura por proceso.',
    },
    estimatedPerSeller: {
      socketTransferMbPerHour: 23.4,
      incrementalRamMb: 4.9,
      snapshotMongoQueries: 2,
      sourceType: 'CALCULADO',
      formula: '29.25 MB / 3 min / 25 vendedores * 60 min (payloads JSON serializados)',
    },
    currentProcess: {
      rssMb,
      referenceLimitMb,
      memoryMarginMb,
      cpuPercent: proc.nodeProcess?.latest?.cpuPercent ?? null,
      hostCpuPercent: proc.nodeProcess?.latest?.hostCpuPercent ?? null,
      saturated: proc.nodeProcess?.saturated ?? false,
      mongoState: db.state,
      mongoOpsObserved: db.observedByMio?.totalOps ?? 0,
    },
    providerRestrictions: [
      { provider: 'Render Free', limit: '512 MB RAM · CPU compartida', impact: 'Primer límite de CPU/RAM en producción.' },
      { provider: 'MongoDB Atlas M0', limit: '512 MB almacenamiento · 100 ops/s · 500 conexiones', impact: 'Latencia de red + tope de ops/s en ráfagas.' },
      { provider: 'Euler Stream Community', limit: '1,500 req/día (excluye identidad 11.3)', impact: 'Bloquea identidad post-LIVE hasta pasar a Business ($50/mes).' },
      { provider: 'Brevo Free', limit: '300 correos/día', impact: 'Tope diario de notificaciones/verificación.' },
    ],
  };
}

async function getOverview(period = 'today') {
  const now = new Date().toISOString();
  const env = config.environmentName();
  const proc = processCollector.snapshot();
  const http = httpCollector.snapshot();
  const sock = socketCollector.snapshot();
  const db = await mongoCollector.snapshot();
  const liveSnap = liveCollector.snapshot();
  const health = await getHealth();
  let costsDash = null;
  try {
    costsDash = await costService.getCostsDashboard('normal');
  } catch {
    costsDash = null;
  }
  let growthReal = null;
  try {
    growthReal = await growthService.collectRealGrowthAndFunnel();
  } catch {
    growthReal = null;
  }
  let alertSummary = null;
  try {
    alertSummary = await alertService.getSummaryOnly();
  } catch {
    alertSummary = null;
  }

  const latestProc = proc.nodeProcess?.latest || null;
  const commHttp = http.commercial || {};
  const storageTotalMb = db.storage
    ? Math.round(((db.storage.dataSizeMb || 0) + (db.storage.indexSizeMb || 0)) * 100) / 100
    : null;

  const latencySeries = (commHttp.series || []).slice(-12).map((b) => ({
    label: b.label,
    value: b.avgMs,
  }));

  return {
    environment: env,
    isSynthetic: false,
    instanceId: config.INSTANCE_ID,
    startedAt: config.STARTED_AT,
    historyLostOnRestart: true,
    updatedAt: now,
    stale: false,
    general: {
      platformHealth: health.platformHealth,
      backendStatus: health.backendStatus,
      databaseStatus: health.databaseStatus,
      integrationsStatus: health.integrationsStatus,
      activeIncidents: alertSummary
        ? metric(alertSummary.activeCount, 'incidentes', 'infra:alertEngine', `Incidentes activos (críticos: ${alertSummary.criticalCount}, altos: ${alertSummary.highCount}).`, { period, updatedAt: now })
        : unmeasured('Incidencias activas del motor de alertas (INFRA-10).', 'incidencias', period),
      environmentLabel: env === 'production' ? 'Producción' : env === 'test' ? 'Pruebas' : 'Desarrollo local',
    },
    realtime: {
      connectedSellers: metric(sock.uniqueSellers ?? null, 'vendedores', 'socket.io:/cabina-socket', 'Vendedores únicos conectados a /cabina-socket.', { period, updatedAt: now }),
      connectedBuyers: metric(0, 'compradores', 'arquitectura:mio', 'Los compradores no mantienen conexión Socket.IO en la arquitectura actual.', { period, updatedAt: now, displayValue: '0 (sin Socket.IO)', sourceType: 'MANUAL' }),
      activeLives: metric(liveSnap.globalStats?.active ?? 0, 'LIVE', 'infra:liveCollector', 'Transmisiones LIVE conectadas en este proceso.', { period, updatedAt: now }),
      commentsPerMinute: metric(liveSnap.globalStats?.commentsPerMin ?? 0, 'com/min', 'infra:liveCollector', 'Comentarios recibidos por minuto en capturas activas.', { period, updatedAt: now }),
      reservationsGenerated: unmeasured('Reservas generadas en el periodo (INFRA-04/09).', 'reservas', period),
      ordersCompleted: unmeasured('Pedidos completados en el periodo (INFRA-09).', 'pedidos', period),
    },
    resources: {
      cpuPercent: metric(latestProc?.cpuPercent ?? null, '%', 'node:process.cpuUsage', 'Consumo de CPU del proceso Node.js.', { period, updatedAt: now }),
      memoryMb: metric(latestProc?.rssMb ?? null, 'MB', 'node:process.memoryUsage.rss', 'Memoria RSS del proceso Node.js (distinta al límite del servidor).', { period, updatedAt: now }),
      storageMb: metric(storageTotalMb, 'MB', 'mongodb:db.stats', 'Tamaño de datos + índices en MongoDB (cacheado 60s).', { period, updatedAt: now, scope: 'database' }),
      activeConnections: metric(sock.activeConnections ?? null, 'conexiones', 'socket.io:/cabina-socket', 'Sockets activos en /cabina-socket (límite 100).', { period, updatedAt: now }),
      latencyP95Ms: metric(commHttp.latency?.p95Ms ?? null, 'ms', 'express:http_histogram', 'Percentil 95 de latencia HTTP comercial (excluye /api/admin/infra).', { period, updatedAt: now }),
      errorRatePercent: metric(commHttp.errorRatePercent ?? null, '%', 'express:http_5xx', 'Porcentaje de respuestas HTTP 5xx comerciales.', { period, updatedAt: now, formula: '(5xx / total_comercial) * 100', sourceType: 'CALCULADO' }),
    },
    capacity: {
      configuredLimit: {
        value: 50,
        displayValue: '50 (normal) / 1 (obs.)',
        unit: 'LIVE/proceso',
        sourceType: 'MANUAL',
        source: 'cabinaService.js (límite en código)',
        period: 'estático',
        updatedAt: now,
        confidence: 'alta',
        description: 'Tope defensivo en código; no equivale a capacidad demostrada.',
      },
      observedPeak: metric(sock.peakConnections ?? null, 'sockets', 'socket.io:/cabina-socket', 'Pico de conexiones Socket.IO observado desde el último arranque.', { period, updatedAt: now }),
      validatedCapacity: {
        value: null,
        displayValue: 'Capacidad pendiente de validación',
        unit: 'LIVE',
        sourceType: 'NO_DISPONIBLE',
        source: 'Pruebas de carga INFRA-06 / INFRA-14',
        period,
        updatedAt: null,
        confidence: 'sin_evidencia',
        description: 'Capacidad máxima pendiente de pruebas de carga controladas.',
      },
      availableCapacity: unmeasured('Capacidad disponible estimada (motor INFRA-06).', '%', period),
      primaryBottleneck: 'Pendiente de motor de capacidad (INFRA-06) y pruebas de carga',
      operatingMarginPercent: unmeasured('Margen operativo estimado (INFRA-06).', '%', period),
      validationStatus: 'Capacidad pendiente de validación',
    },
    financial: costsDash
      ? {
          monthlySpendUsd: metric(costsDash.header.confirmedMonthlyUsd, 'USD', 'infra:costService', 'Gasto mensual confirmado en proveedores activos.', { period, updatedAt: now, sourceType: costsDash.header.confirmedMonthlyUsd > 0 ? 'MANUAL' : 'PROVEEDOR' }),
          monthlyBudgetUsd: metric(costsDash.header.monthlyBudgetUsd, 'USD', 'infra:costService', 'Presupuesto mensual configurado por el administrador.', { period, updatedAt: now, sourceType: 'MANUAL' }),
          monthlyProjectionUsd: metric(costsDash.header.estimatedMonthlyUsd, 'USD', 'infra:costEngine', 'Proyección mensual estimada con 5 vendedores base.', { period, updatedAt: now, sourceType: 'ESTIMADO' }),
          costPerSellerUsd: metric(costsDash.profitabilityContract?.estimatedCostPerActiveSellerUsd ?? null, 'USD', 'infra:costEngine', 'Costo mensual promedio estimado por vendedor activo.', { period, updatedAt: now, sourceType: 'ESTIMADO' }),
          mioOwnRevenueUsd: unmeasured('Ingresos propios de MIO (INFRA-08).', 'USD', period),
          operatingResultUsd: unmeasured('Resultado operativo de MIO (INFRA-08).', 'USD', period),
          nextPotentialExpense: costsDash.header.nextExpectedExpense,
        }
      : {
          monthlySpendUsd: unmeasured('Gasto mensual en proveedores (INFRA-07).', 'USD', period),
          monthlyBudgetUsd: unmeasured('Presupuesto mensual configurado (INFRA-07).', 'USD', period),
          monthlyProjectionUsd: unmeasured('Proyección de cierre mensual (INFRA-07).', 'USD', period),
          costPerSellerUsd: unmeasured('Costo por vendedor activo (INFRA-07).', 'USD', period),
          mioOwnRevenueUsd: unmeasured('Ingresos propios de MIO (INFRA-08).', 'USD', period),
          operatingResultUsd: unmeasured('Resultado operativo de MIO (INFRA-08).', 'USD', period),
          nextPotentialExpense: 'Pendiente de inventario de proveedores (INFRA-05 / INFRA-07)',
        },
    growth: growthReal?.dbConnected
      ? {
          registeredSellers: metric(growthReal.metrics.registeredSellers.value, 'vendedores', 'mongodb:users', 'Vendedores registrados (INFRA-09).', { period, updatedAt: now }),
          activeSellers: metric(growthReal.metrics.mauSellers.value, 'vendedores', 'mongodb:lives', 'Vendedores con actividad LIVE en 30d (INFRA-09).', { period, updatedAt: now }),
          registeredBuyers: metric(growthReal.metrics.registeredBuyers.value, 'compradores', 'mongodb:users', 'Compradores registrados (INFRA-09).', { period, updatedAt: now }),
          newAccounts: metric(growthReal.metrics.newSellers30d.value, 'cuentas', 'mongodb:users', 'Nuevos vendedores últimos 30d (INFRA-09).', { period, updatedAt: now }),
          retentionPercent: unmeasured('Retención por cohortes (requiere >=2 meses completos).', '%', period),
          activityTrend: [],
        }
      : {
          registeredSellers: unmeasured('Vendedores registrados (INFRA-09).', 'vendedores', period),
          activeSellers: unmeasured('Vendedores activos (INFRA-09).', 'vendedores', period),
          registeredBuyers: unmeasured('Compradores registrados (INFRA-09).', 'compradores', period),
          newAccounts: unmeasured('Nuevas cuentas (INFRA-09).', 'cuentas', period),
          retentionPercent: unmeasured('Retención de vendedores (INFRA-09).', '%', period),
          activityTrend: [],
        },
    series: {
      latencyP95: latencySeries,
    },
    recommendations: [],
  };
}

module.exports = {
  getOverview,
  getRuntime,
  getHttp,
  getSocket,
  getDatabase,
  getHealth,
  getLive,
  getLiveDetail,
  getCapacity,
};
