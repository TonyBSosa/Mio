const mongoose = require('mongoose');
const InfraTelemetryBucket = require('../models/infraTelemetryBucket');
const InfraIncidentRecord = require('../models/infraIncidentRecord');
const InfraLiveSummary = require('../models/infraLiveSummary');
const InfraRetentionConfig = require('../models/infraRetentionConfig');

// Lista blanca explícita: ninguna limpieza administrativa puede tocar colecciones comerciales o auditorías.
const AUTHORIZED_TELEMETRY_COLLECTIONS = Object.freeze([
  'infra_telemetry_buckets',
  'infra_incidents',
  'infra_live_summaries',
]);

const COLLECTION_MODELS = {
  infra_telemetry_buckets: InfraTelemetryBucket,
  infra_incidents: InfraIncidentRecord,
  infra_live_summaries: InfraLiveSummary,
};

const CACHE_TTL_MS = 60000;
let storageCache = { fetchedAt: 0, data: null };

function defaultRetentionConfig() {
  return {
    configKey: 'default',
    telemetryBudgetMb: 35,
    minuteRetentionDays: 3,
    hourRetentionDays: 30,
    dayRetentionDays: 365,
    persistenceEnabled: true,
    lastPersistedAt: null,
    lastCleanupAt: null,
    lastCleanupDeletedCount: 0,
    droppedTelemetryCount: 0,
  };
}

async function getRetentionConfig() {
  if (mongoose.connection.readyState !== 1) return defaultRetentionConfig();
  try {
    const doc = await InfraRetentionConfig.findOne({ configKey: 'default' }).lean();
    return doc ? { ...defaultRetentionConfig(), ...doc } : defaultRetentionConfig();
  } catch {
    return defaultRetentionConfig();
  }
}

async function updateRetentionConfig(payload = {}) {
  if (mongoose.connection.readyState !== 1) {
    throw Object.assign(new Error('Base de datos no disponible'), { status: 503, mensaje: 'MongoDB no disponible' });
  }
  const num = (v, min, max, name) => {
    const n = Number(v);
    if (!Number.isFinite(n) || n < min || n > max) {
      throw Object.assign(new Error(`Campo inválido: ${name}`), { status: 400, mensaje: `${name} fuera de rango (${min}–${max})` });
    }
    return Math.round(n);
  };
  const patch = {};
  if (payload.telemetryBudgetMb !== undefined) patch.telemetryBudgetMb = num(payload.telemetryBudgetMb, 10, 200, 'telemetryBudgetMb');
  if (payload.minuteRetentionDays !== undefined) patch.minuteRetentionDays = num(payload.minuteRetentionDays, 1, 7, 'minuteRetentionDays');
  if (payload.hourRetentionDays !== undefined) patch.hourRetentionDays = num(payload.hourRetentionDays, 7, 90, 'hourRetentionDays');
  if (payload.dayRetentionDays !== undefined) patch.dayRetentionDays = num(payload.dayRetentionDays, 30, 730, 'dayRetentionDays');
  if (typeof payload.persistenceEnabled === 'boolean') patch.persistenceEnabled = payload.persistenceEnabled;

  const updated = await InfraRetentionConfig.findOneAndUpdate(
    { configKey: 'default' },
    { $set: { ...patch, configKey: 'default' } },
    { new: true, upsert: true, setDefaultsOnInsert: true },
  ).lean();
  storageCache = { fetchedAt: 0, data: null };
  return updated;
}

async function measureTelemetryStorage(force = false) {
  const cfg = await getRetentionConfig();
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    return {
      dbConnected: false,
      budgetMb: cfg.telemetryBudgetMb,
      totalLogicalMb: null,
      totalStorageMb: null,
      totalIndexMb: null,
      usedPercent: null,
      budgetStatus: 'unknown',
      collections: [],
    };
  }
  const now = Date.now();
  if (!force && storageCache.data && now - storageCache.fetchedAt < CACHE_TTL_MS) {
    return storageCache.data;
  }

  const collections = [];
  let totalLogicalMb = 0;
  let totalStorageMb = 0;
  let totalIndexMb = 0;

  for (const name of AUTHORIZED_TELEMETRY_COLLECTIONS) {
    try {
      const stats = await mongoose.connection.db.command({ collStats: name, scale: 1024 * 1024 });
      const dataMb = Math.round((stats.size || 0) * 1000) / 1000;
      const storMb = Math.round((stats.storageSize || 0) * 1000) / 1000;
      const idxMb = Math.round((stats.totalIndexSize || 0) * 1000) / 1000;
      totalLogicalMb += dataMb;
      totalStorageMb += storMb;
      totalIndexMb += idxMb;
      collections.push({
        collection: name,
        documents: stats.count || 0,
        logicalMb: dataMb,
        storageMb: storMb,
        indexMb: idxMb,
        totalWithIndexMb: Math.round((dataMb + idxMb) * 1000) / 1000,
      });
    } catch {
      collections.push({ collection: name, documents: 0, logicalMb: 0, storageMb: 0, indexMb: 0, totalWithIndexMb: 0 });
    }
  }

  const round3 = (v) => Math.round(v * 1000) / 1000;
  const totalCombinedMb = round3(totalLogicalMb + totalIndexMb);
  const usedPercent = cfg.telemetryBudgetMb > 0 ? Math.round((totalCombinedMb / cfg.telemetryBudgetMb) * 10000) / 100 : 0;

  let budgetStatus = 'normal';
  if (usedPercent >= 100) budgetStatus = 'exhausted';
  else if (usedPercent >= 90) budgetStatus = 'critical';
  else if (usedPercent >= 80) budgetStatus = 'warning';
  else if (usedPercent >= 60) budgetStatus = 'attention';

  const result = {
    dbConnected: true,
    budgetMb: cfg.telemetryBudgetMb,
    totalLogicalMb: round3(totalLogicalMb),
    totalStorageMb: round3(totalStorageMb),
    totalIndexMb: round3(totalIndexMb),
    totalCombinedMb,
    usedPercent,
    budgetStatus,
    collections,
  };
  storageCache = { fetchedAt: now, data: result };
  return result;
}

async function cleanupExpiredTelemetry({ aggressive = false, maxDeleteBatch = 500 } = {}) {
  if (mongoose.connection.readyState !== 1) return { deletedCount: 0, reason: 'db_disconnected' };
  const now = new Date();
  let deletedCount = 0;

  // Solo opera sobre la lista blanca AUTHORIZED_TELEMETRY_COLLECTIONS
  for (const colName of AUTHORIZED_TELEMETRY_COLLECTIONS) {
    const Model = COLLECTION_MODELS[colName];
    if (!Model) continue;
    const expiredDocs = await Model.find({ expiresAt: { $lte: now } }, { _id: 1 }).limit(maxDeleteBatch).lean();
    if (expiredDocs.length > 0) {
      const res = await Model.deleteMany({ _id: { $in: expiredDocs.map((d) => d._id) } });
      deletedCount += res.deletedCount || 0;
    }
  }

  // Si el presupuesto está en >=90% (aggressive), podar buckets de minuto más antiguos preservando hora y día
  if (aggressive) {
    const oldestMinutes = await InfraTelemetryBucket.find({ granularity: 'minute' }, { _id: 1 })
      .sort({ bucketStart: 1 })
      .limit(maxDeleteBatch)
      .lean();
    if (oldestMinutes.length > 0) {
      const res = await InfraTelemetryBucket.deleteMany({ _id: { $in: oldestMinutes.map((d) => d._id) } });
      deletedCount += res.deletedCount || 0;
    }
  }

  await InfraRetentionConfig.findOneAndUpdate(
    { configKey: 'default' },
    { $set: { lastCleanupAt: now, lastCleanupDeletedCount: deletedCount, configKey: 'default' } },
    { upsert: true },
  );
  storageCache = { fetchedAt: 0, data: null };
  return { deletedCount, cleanedAt: now.toISOString(), authorizedOnly: true };
}

function projectTelemetryStorage(cfg = defaultRetentionConfig()) {
  // Tamaños observados por documento + índices (estimación de laboratorio: ~700 B bucket, ~500 B resumen LIVE)
  const bucketBytes = 700;
  const summaryBytes = 500;
  const sellerProfiles = [5, 25, 100];
  const horizons = [7, 30, 90, 365];

  return sellerProfiles.map((activeSellers) => {
    const liveSummariesPerDay = activeSellers * 1.2;
    const rows = horizons.map((days) => {
      const minDays = Math.min(days, cfg.minuteRetentionDays || 3);
      const hrDays = Math.min(days, cfg.hourRetentionDays || 30);
      const dayDays = Math.min(days, cfg.dayRetentionDays || 365);
      const sumDays = Math.min(days, 90);

      const minuteDocs = minDays * 1440;
      const hourDocs = hrDays * 24;
      const dayDocs = dayDays;
      const summaryDocs = Math.round(sumDays * liveSummariesPerDay);

      const totalMb = Math.round((((minuteDocs + hourDocs + dayDocs) * bucketBytes + summaryDocs * summaryBytes) / (1024 * 1024)) * 1000) / 1000;
      return {
        days,
        totalMb,
        steadyStateReached: days >= Math.max(cfg.dayRetentionDays || 365, 90),
        within35MbBudget: totalMb <= (cfg.telemetryBudgetMb || 35),
      };
    });
    return { activeSellers, projections: rows };
  });
}

module.exports = {
  AUTHORIZED_TELEMETRY_COLLECTIONS,
  getRetentionConfig,
  updateRetentionConfig,
  measureTelemetryStorage,
  cleanupExpiredTelemetry,
  projectTelemetryStorage,
};
