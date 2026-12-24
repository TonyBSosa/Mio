const mongoose = require('mongoose');
const InfraProviderConfig = require('../models/infraProviderConfig');
const InfraProviderHistory = require('../models/infraProviderHistory');
const { evaluateResourceQuota } = require('./quotaEngine');
const { ADAPTER_REGISTRY } = require('./providerAdapters');
const { processCollector } = require('./processCollector');
const { httpCollector } = require('./httpCollector');
const { mongoCollector } = require('./mongoCollector');
const { liveCollector } = require('./liveCollector');
const { eulerCollector } = require('./eulerCollector');
const { serviceCollectors } = require('./serviceCollectors');
const config = require('./config');

const TELEMETRY_BUDGET_MB = 35;

const DEFAULT_PROVIDERS = [
  {
    providerId: 'render',
    name: 'Render',
    category: 'hosting',
    roleInMio: 'Hosting estático de Angular PWA y servicio web Node.js/Express.',
    environment: 'all',
    isContractedActive: true,
    planName: 'Free (referencia pública)',
    planVerificationStatus: 'reference_only',
    priceType: 'public_reference',
    monthlyPrice: 0,
    annualPrice: null,
    currency: 'USD',
    billingPeriod: 'free',
    officialPanelUrl: 'https://dashboard.render.com/',
    officialPricingUrl: 'https://render.com/pricing',
    measurementMethod: 'Observación local Node.js (API Render pendiente de key read-only)',
    criticalDependency: true,
    interruptionImpact: 'Indisponibilidad total del frontend web y API REST/Socket.IO.',
    alternatives: ['Railway', 'Fly.io', 'AWS App Runner'],
    resources: [
      { resourceId: 'render-ram', name: 'Memoria RAM proceso Node.js (vs 512 MB ref.)', unit: 'MB', quotaType: 'per_instance', includedAmount: 512 },
      { resourceId: 'render-cpu', name: 'CPU proceso Node.js', unit: '%', quotaType: 'per_instance', includedAmount: null },
      { resourceId: 'render-bandwidth', name: 'Transferencia HTTP saliente observada', unit: 'MB', quotaType: 'monthly', includedAmount: 102400 },
      { resourceId: 'render-hours', name: 'Horas de instancia mensuales (referencia Free 750h)', unit: 'horas', quotaType: 'monthly', includedAmount: 750 },
    ],
  },
  {
    providerId: 'mongodb-atlas',
    name: 'MongoDB Atlas',
    category: 'database',
    roleInMio: 'Base de datos principal transaccional (comercio, usuarios, sesiones, auditoría).',
    environment: 'all',
    isContractedActive: true,
    planName: 'Free Cluster M0 (referencia pública)',
    planVerificationStatus: 'reference_only',
    priceType: 'public_reference',
    monthlyPrice: 0,
    annualPrice: null,
    currency: 'USD',
    billingPeriod: 'free',
    officialPanelUrl: 'https://cloud.mongodb.com/',
    officialPricingUrl: 'https://www.mongodb.com/pricing',
    measurementMethod: 'mongoCollector + db.stats() cacheado 60s',
    criticalDependency: true,
    interruptionImpact: 'Bloqueo completo de login, catálogo, apartados, pedidos y auditoría.',
    alternatives: ['MongoDB Atlas M2/M10', 'DocumentDB'],
    resources: [
      { resourceId: 'atlas-storage', name: 'Almacenamiento datos + índices (M0 512 MB)', unit: 'MB', quotaType: 'cumulative', includedAmount: 512 },
      { resourceId: 'atlas-telemetry-budget', name: 'Presupuesto interno de telemetría MIO', unit: 'MB', quotaType: 'cumulative', includedAmount: TELEMETRY_BUDGET_MB },
      { resourceId: 'atlas-connections', name: 'Conexiones simultáneas (M0 máx. 500)', unit: 'conexiones', quotaType: 'concurrent', includedAmount: 500 },
      { resourceId: 'atlas-ops', name: 'Operaciones observadas por MIO (ref. 100 ops/s)', unit: 'ops', quotaType: 'rate_per_sec', includedAmount: 100 },
    ],
  },
  {
    providerId: 'supabase',
    name: 'Supabase Storage',
    category: 'storage',
    roleInMio: 'Almacenamiento privado de comprobantes WebP y URLs firmadas de 60s.',
    environment: 'all',
    isContractedActive: true,
    planName: 'Free (referencia pública 1 GB / 5 GB egress)',
    planVerificationStatus: 'reference_only',
    priceType: 'public_reference',
    monthlyPrice: 0,
    annualPrice: null,
    currency: 'USD',
    billingPeriod: 'free',
    officialPanelUrl: 'https://supabase.com/dashboard',
    officialPricingUrl: 'https://supabase.com/pricing',
    measurementMethod: 'Contadores de carga/borrado/firmas en comprobanteStorage.js',
    criticalDependency: true,
    interruptionImpact: 'No se pueden subir ni verificar comprobantes de pago.',
    alternatives: ['Cloudflare R2', 'AWS S3'],
    resources: [
      { resourceId: 'supa-storage', name: 'Almacenamiento acumulado conocido (subidas locales)', unit: 'MB', quotaType: 'cumulative', includedAmount: 1024 },
      { resourceId: 'supa-signed-urls', name: 'URLs firmadas generadas (no equivale a descarga)', unit: 'firmas', quotaType: 'monthly', includedAmount: null },
    ],
  },
  {
    providerId: 'euler-stream',
    name: 'Euler Stream',
    category: 'live_capture',
    roleInMio: 'Firma Webcast para @tokioapp/connector (experimento identidad 11.3 desactivado).',
    environment: 'all',
    isContractedActive: true,
    planName: 'Community (referencia pública 1,500 req/día)',
    planVerificationStatus: 'reference_only',
    priceType: 'public_reference',
    monthlyPrice: 0,
    annualPrice: null,
    currency: 'USD',
    billingPeriod: 'free',
    officialPanelUrl: 'https://www.eulerstream.com/dashboard',
    officialPricingUrl: 'https://www.eulerstream.com/pricing',
    measurementMethod: 'eulerCollector (solo llamadas observables desde MIO)',
    criticalDependency: false,
    interruptionImpact: 'Impide captura LIVE externa; el comercio manual y vitrina continúan operando.',
    alternatives: ['Euler Business ($50/mes)', 'Captura simulada/manual'],
    resources: [
      { resourceId: 'euler-sign', name: 'Solicitudes de firma/conexión observadas (diario)', unit: 'solicitudes', quotaType: 'daily', includedAmount: 1500 },
      { resourceId: 'euler-identity', name: 'Resolución de identidad 11.3 (desactivada)', unit: 'consultas', quotaType: 'daily', includedAmount: 0 },
    ],
  },
  {
    providerId: 'tiktok-developers',
    name: 'TikTok Developers',
    category: 'auth',
    roleInMio: 'Login Kit OAuth para autenticación y vinculación de cuentas.',
    environment: 'all',
    isContractedActive: true,
    planName: 'Sandbox / App estándar (sin cuota de facturación)',
    planVerificationStatus: 'reference_only',
    priceType: 'public_reference',
    monthlyPrice: 0,
    annualPrice: null,
    currency: 'USD',
    billingPeriod: 'free',
    officialPanelUrl: 'https://developers.tiktok.com/',
    officialPricingUrl: 'https://developers.tiktok.com/',
    measurementMethod: 'serviceCollectors (OAuth local) + aprobación manual',
    criticalDependency: false,
    interruptionImpact: 'Deshabilita login/vinculación TikTok; login local por correo sigue operando.',
    manualApprovalStatus: 'Sandbox verificado; producción pendiente de revisión',
    alternatives: ['Login local por correo y contraseña'],
    resources: [
      { resourceId: 'tiktok-oauth', name: 'Flujos OAuth completados en sesión', unit: 'logins', quotaType: 'monthly', unlimited: true, includedAmount: null },
    ],
  },
  {
    providerId: 'brevo',
    name: 'Brevo',
    category: 'email',
    roleInMio: 'Envío transaccional HTTPS (verificación, recuperación y avisos de reserva).',
    environment: 'all',
    isContractedActive: true,
    planName: 'Free (referencia pública 300 correos/día)',
    planVerificationStatus: 'reference_only',
    priceType: 'public_reference',
    monthlyPrice: 0,
    annualPrice: null,
    currency: 'USD',
    billingPeriod: 'free',
    officialPanelUrl: 'https://app.brevo.com/',
    officialPricingUrl: 'https://www.brevo.com/pricing/',
    measurementMethod: 'serviceCollectors en correoService.js (API /v3/account preparada)',
    criticalDependency: true,
    interruptionImpact: 'Retrasa verificación de cuentas nuevas, recuperación de clave y avisos.',
    alternatives: ['SMTP propio', 'Resend', 'Amazon SES'],
    resources: [
      { resourceId: 'brevo-daily', name: 'Correos diarios aceptados/solicitados', unit: 'correos', quotaType: 'daily', includedAmount: 300 },
    ],
  },
  {
    providerId: 'github-actions',
    name: 'GitHub Actions',
    category: 'ci_cd',
    roleInMio: 'Ejecución automática de pruebas MIO (Node + Angular + build).',
    environment: 'all',
    isContractedActive: true,
    planName: 'Free (público ilimitado / privado 2,000 min/mes)',
    planVerificationStatus: 'reference_only',
    priceType: 'public_reference',
    monthlyPrice: 0,
    annualPrice: null,
    currency: 'USD',
    billingPeriod: 'free',
    officialPanelUrl: 'https://github.com/TonyBSosa/Mio/actions',
    officialPricingUrl: 'https://github.com/pricing',
    measurementMethod: 'Manual (API REST billing preparada)',
    criticalDependency: false,
    interruptionImpact: 'No afecta operación en vivo; solo detiene validación CI en pull/push.',
    alternatives: ['Ejecución local npm run dev:test'],
    resources: [
      { resourceId: 'gha-minutes', name: 'Minutos CI mensuales', unit: 'minutos', quotaType: 'monthly', includedAmount: 2000 },
    ],
  },
  {
    providerId: 'aws',
    name: 'AWS (Referencia / Alternativa futura)',
    category: 'other',
    roleInMio: 'Proveedor de comparación futura (no utilizado actualmente por MIO).',
    environment: 'all',
    isContractedActive: false,
    planName: 'No contratado',
    planVerificationStatus: 'unverified',
    priceType: 'public_reference',
    monthlyPrice: null,
    annualPrice: null,
    currency: 'USD',
    billingPeriod: 'unknown',
    officialPanelUrl: 'https://console.aws.amazon.com/',
    officialPricingUrl: 'https://aws.amazon.com/pricing/',
    measurementMethod: 'No aplica (sin cuenta activa)',
    criticalDependency: false,
    interruptionImpact: 'Ninguno actualmente.',
    alternatives: ['Render + Atlas + Supabase'],
    resources: [],
  },
];

let dbBreakdownCache = { fetchedAt: 0, data: null };

async function getMongoBreakdown() {
  const conn = mongoose.connection;
  if (!conn || conn.readyState !== 1 || !conn.db) return null;
  const now = Date.now();
  if (dbBreakdownCache.data && now - dbBreakdownCache.fetchedAt < 60000) {
    return dbBreakdownCache.data;
  }
  try {
    const collections = await conn.db.listCollections({}, { nameOnly: true }).toArray();
    const groups = { commercialMb: 0, adminMb: 0, telemetryMb: 0, otherMb: 0, totalDocs: 0 };
    for (const c of collections.slice(0, 40)) {
      try {
        const stats = await conn.db.command({ collStats: c.name, scale: 1024 * 1024 });
        const mb = (stats.size || 0) + (stats.totalIndexSize || 0);
        groups.totalDocs += stats.count || 0;
        if (c.name.startsWith('infra_')) groups.telemetryMb += mb;
        else if (c.name.includes('auditoria')) groups.adminMb += mb;
        else if (['productos', 'pedidos', 'lives', 'clientes', 'solicitudapartados', 'comprobantes'].some((k) => c.name.includes(k))) {
          groups.commercialMb += mb;
        } else {
          groups.otherMb += mb;
        }
      } catch {
        // Ignorar colecciones sin permiso collStats.
      }
    }
    const round2 = (v) => Math.round(v * 100) / 100;
    const data = {
      commercialMb: round2(groups.commercialMb),
      adminMb: round2(groups.adminMb),
      telemetryMb: round2(groups.telemetryMb),
      otherMb: round2(groups.otherMb),
      totalDocs: groups.totalDocs,
      telemetryBudgetMb: TELEMETRY_BUDGET_MB,
    };
    dbBreakdownCache = { fetchedAt: now, data };
    return data;
  } catch {
    return dbBreakdownCache.data;
  }
}

function validateSafeHttpsUrl(raw) {
  if (raw === '' || raw === undefined || raw === null) return '';
  if (typeof raw !== 'string' || raw.length > 300 || /[\r\n\s]/.test(raw)) {
    throw Object.assign(new Error('URL inválida'), { status: 400, mensaje: 'URL oficial inválida' });
  }
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw Object.assign(new Error('URL inválida'), { status: 400, mensaje: 'URL oficial inválida' });
  }
  if (url.protocol !== 'https:' || url.username || url.password || /^(localhost|127\.|10\.|192\.168\.|169\.254\.)/i.test(url.hostname)) {
    throw Object.assign(new Error('URL no permitida'), { status: 400, mensaje: 'Solo se permiten URLs HTTPS públicas oficiales' });
  }
  return url.href;
}

function liveConsumedMap(proc, http, mongo, live, euler, svc) {
  const bytesOutMb = http.commercial?.bytesOut ? Math.round((http.commercial.bytesOut / (1024 * 1024)) * 1000) / 1000 : 0;
  const mongoTotalMb = mongo.storage ? Math.round(((mongo.storage.dataSizeMb || 0) + (mongo.storage.indexSizeMb || 0)) * 100) / 100 : null;
  const supaMb = svc.storage.knownBytesNet ? Math.round((svc.storage.knownBytesNet / (1024 * 1024)) * 1000) / 1000 : 0;

  return {
    'render-ram': { consumed: proc.nodeProcess?.latest?.rssMb ?? null, sourceType: 'REAL' },
    'render-cpu': { consumed: proc.nodeProcess?.latest?.cpuPercent ?? null, sourceType: 'REAL' },
    'render-bandwidth': { consumed: bytesOutMb, sourceType: 'REAL' },
    'render-hours': { consumed: null, sourceType: 'NO_DISPONIBLE' }, // Uptime de proceso != horas facturadas Render
    'atlas-storage': { consumed: mongoTotalMb, sourceType: mongoTotalMb !== null ? 'REAL' : 'NO_DISPONIBLE' },
    'atlas-telemetry-budget': { consumed: null, sourceType: 'NO_DISPONIBLE' },
    'atlas-connections': { consumed: mongo.pool?.checkedOut ?? null, sourceType: mongo.state === 'connected' ? 'REAL' : 'NO_DISPONIBLE' },
    'atlas-ops': { consumed: mongo.observedByMio?.totalOps ?? 0, sourceType: 'REAL' },
    'supa-storage': { consumed: supaMb, sourceType: 'REAL' },
    'supa-signed-urls': { consumed: svc.storage.signedUrlsGenerated, sourceType: 'REAL' },
    'euler-sign': { consumed: euler.observedByMio?.signRequests ?? 0, sourceType: 'REAL' },
    'euler-identity': { consumed: euler.observedByMio?.identityLookups ?? 0, sourceType: 'REAL' },
    'tiktok-oauth': { consumed: svc.tiktok.oauthSuccess, sourceType: 'REAL' },
    'brevo-daily': { consumed: svc.email.dailyObserved, sourceType: 'REAL' },
    'gha-minutes': { consumed: null, sourceType: 'NO_DISPONIBLE' },
  };
}

async function listProviders() {
  const proc = processCollector.snapshot();
  const http = httpCollector.snapshot();
  const mongo = await mongoCollector.snapshot();
  const live = liveCollector.snapshot();
  const euler = eulerCollector.snapshot();
  const svc = serviceCollectors.snapshot();
  const breakdown = await getMongoBreakdown();

  const observed = liveConsumedMap(proc, http, mongo, live, euler, svc);
  if (breakdown) {
    observed['atlas-telemetry-budget'] = { consumed: breakdown.telemetryMb, sourceType: 'REAL' };
  }

  let dbConfigs = new Map();
  if (mongoose.connection.readyState === 1) {
    try {
      const docs = await InfraProviderConfig.find({}).lean();
      dbConfigs = new Map(docs.map((d) => [d.providerId, d]));
    } catch {
      // Fallback seguro a valores por defecto.
    }
  }

  const providers = DEFAULT_PROVIDERS.map((base) => {
    const saved = dbConfigs.get(base.providerId);
    const merged = saved ? { ...base, ...saved } : { ...base };
    const resources = (merged.resources || []).map((res) => {
      const obs = observed[res.resourceId] || { consumed: null, sourceType: 'NO_DISPONIBLE' };
      const useManual = res.manualConsumed !== null && res.manualConsumed !== undefined && obs.consumed === null;
      const effectiveConsumed = useManual ? res.manualConsumed : obs.consumed;
      const effectiveSourceType = useManual ? 'MANUAL' : obs.sourceType;
      const quota = evaluateResourceQuota({
        consumed: effectiveConsumed,
        limit: res.includedAmount,
        unlimited: Boolean(res.unlimited),
        quotaType: res.quotaType,
        periodStartDay: res.periodStartDay || 1,
        thresholds: res.thresholds,
        providerAvailable: true,
      });
      return {
        ...res,
        consumed: quota.consumed,
        sourceType: effectiveSourceType,
        quota,
      };
    });

    return {
      ...merged,
      adapter: ADAPTER_REGISTRY[merged.providerId] || null,
      resources,
    };
  });

  const activeServices = providers.filter((p) => p.isContractedActive);
  const allResources = activeServices.flatMap((p) => p.resources);
  const nearLimitCount = allResources.filter((r) => ['attention', 'warning', 'critical', 'exhausted'].includes(r.quota.trafficLight)).length;
  const unmeasuredCount = allResources.filter((r) => ['unconfigured', 'unknown_consumption'].includes(r.quota.trafficLight)).length;
  const knownFixedMonthlyUsd = activeServices.reduce((acc, p) => acc + (p.currency === 'USD' && typeof p.monthlyPrice === 'number' ? p.monthlyPrice : 0), 0);
  const nextRenewal = activeServices
    .map((p) => p.renewalDate)
    .filter(Boolean)
    .sort((a, b) => new Date(a) - new Date(b))[0] || null;

  return {
    enabled: config.isEnabled(),
    updatedAt: new Date().toISOString(),
    summary: {
      activeServicesCount: activeServices.length,
      withIncidentsCount: 0,
      nearLimitCount,
      unmeasuredCount,
      knownFixedMonthlyUsd,
      nextRenewal,
    },
    details: {
      mongoBreakdown: breakdown,
      storageStats: svc.storage,
      emailStats: svc.email,
      tiktokStats: svc.tiktok,
      eulerStats: euler,
    },
    providers,
  };
}

async function updateProvider(providerId, payload, actor = {}) {
  const base = DEFAULT_PROVIDERS.find((p) => p.providerId === providerId);
  if (!base) throw Object.assign(new Error('Proveedor no encontrado'), { status: 404, mensaje: 'Proveedor no registrado' });

  // Nunca permitir guardar secretos ni API keys en metadatos administrativos.
  const forbidden = ['apiKey', 'token', 'password', 'secret', 'cookie', 'connectionString', 'uri'];
  if (Object.keys(payload || {}).some((k) => forbidden.includes(k))) {
    throw Object.assign(new Error('Campo prohibido'), { status: 400, mensaje: 'No se permite almacenar credenciales en la configuración de proveedores' });
  }

  const update = {
    providerId,
    name: base.name,
    category: base.category,
    roleInMio: base.roleInMio,
    isContractedActive: payload.isContractedActive !== undefined ? Boolean(payload.isContractedActive) : base.isContractedActive,
    planName: typeof payload.planName === 'string' && payload.planName.trim() ? payload.planName.trim().slice(0, 100) : base.planName,
    planVerificationStatus: ['verified', 'reference_only', 'unverified'].includes(payload.planVerificationStatus) ? payload.planVerificationStatus : 'verified',
    priceType: ['public_reference', 'confirmed_contract'].includes(payload.priceType) ? payload.priceType : 'confirmed_contract',
    monthlyPrice: payload.monthlyPrice === null || payload.monthlyPrice === '' ? null : Number(payload.monthlyPrice),
    annualPrice: payload.annualPrice === null || payload.annualPrice === '' ? null : Number(payload.annualPrice),
    currency: ['USD', 'HNL'].includes(payload.currency) ? payload.currency : 'USD',
    billingPeriod: ['monthly', 'annual', 'free', 'pay_as_you_go', 'unknown'].includes(payload.billingPeriod) ? payload.billingPeriod : base.billingPeriod,
    renewalDate: payload.renewalDate ? new Date(payload.renewalDate) : null,
    lastVerifiedAt: new Date(),
    officialPanelUrl: payload.officialPanelUrl !== undefined ? validateSafeHttpsUrl(payload.officialPanelUrl) : base.officialPanelUrl,
    officialPricingUrl: payload.officialPricingUrl !== undefined ? validateSafeHttpsUrl(payload.officialPricingUrl) : base.officialPricingUrl,
    adminNotes: typeof payload.adminNotes === 'string' ? payload.adminNotes.slice(0, 500) : '',
    manualApprovalStatus: typeof payload.manualApprovalStatus === 'string' ? payload.manualApprovalStatus.slice(0, 120) : (base.manualApprovalStatus || ''),
  };

  if (update.monthlyPrice !== null && (!Number.isFinite(update.monthlyPrice) || update.monthlyPrice < 0)) {
    throw Object.assign(new Error('Precio inválido'), { status: 400, mensaje: 'El precio mensual debe ser un número válido >= 0' });
  }

  if (Array.isArray(payload.resources)) {
    update.resources = payload.resources.slice(0, 20).map((r) => ({
      resourceId: String(r.resourceId || '').slice(0, 64),
      name: String(r.name || '').slice(0, 100),
      unit: String(r.unit || '').slice(0, 32),
      quotaType: ['daily', 'monthly', 'cumulative', 'concurrent', 'rate_per_sec', 'per_instance', 'per_account', 'shared_project'].includes(r.quotaType) ? r.quotaType : 'monthly',
      includedAmount: r.includedAmount === null || r.includedAmount === '' ? null : Math.max(0, Number(r.includedAmount)),
      unlimited: Boolean(r.unlimited),
      manualConsumed: r.manualConsumed === null || r.manualConsumed === '' || r.manualConsumed === undefined ? null : Math.max(0, Number(r.manualConsumed)),
      manualUpdatedAt: r.manualConsumed !== null && r.manualConsumed !== undefined && r.manualConsumed !== '' ? new Date() : null,
    }));
  } else {
    update.resources = base.resources;
  }

  if (mongoose.connection.readyState === 1) {
    const prev = await InfraProviderConfig.findOne({ providerId }).lean();
    await InfraProviderConfig.findOneAndUpdate(
      { providerId },
      { $set: update },
      { upsert: true, runValidators: true },
    );
    await InfraProviderHistory.create({
      providerId,
      actorId: actor.id || undefined,
      previousPlan: prev?.planName || base.planName,
      newPlan: update.planName,
      previousMonthlyPrice: prev?.monthlyPrice ?? base.monthlyPrice,
      newMonthlyPrice: update.monthlyPrice,
      currency: update.currency,
      reason: typeof payload.reason === 'string' && payload.reason.trim() ? payload.reason.trim().slice(0, 300) : 'Actualización administrativa de proveedor',
    });
  }

  const all = await listProviders();
  return all.providers.find((p) => p.providerId === providerId);
}

async function getProviderHistory(providerId) {
  if (mongoose.connection.readyState !== 1) return [];
  return InfraProviderHistory.find({ providerId }).sort({ changedAt: -1 }).limit(30).lean();
}

module.exports = {
  DEFAULT_PROVIDERS,
  TELEMETRY_BUDGET_MB,
  validateSafeHttpsUrl,
  listProviders,
  updateProvider,
  getProviderHistory,
};
