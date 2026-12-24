const { performance } = require('node:perf_hooks');
const mongoose = require('mongoose');
const config = require('./config');
const InfraTelemetryBucket = require('../models/infraTelemetryBucket');
const InfraIncidentRecord = require('../models/infraIncidentRecord');
const InfraLiveSummary = require('../models/infraLiveSummary');
const InfraRetentionConfig = require('../models/infraRetentionConfig');
const { processCollector } = require('./processCollector');
const { httpCollector } = require('./httpCollector');
const { socketCollector } = require('./socketCollector');
const { mongoCollector } = require('./mongoCollector');
const { liveCollector } = require('./liveCollector');
const retentionService = require('./retentionService');

const MAX_BUFFER = 60;
const pendingBuffer = [];
let totalWritesCount = 0;
let lastFlushDurationMs = 0;
let inFlightFlush = false;

function floorBucket(date, granularity) {
  const d = new Date(date);
  if (granularity === 'minute') {
    d.setUTCSeconds(0, 0);
  } else if (granularity === 'hour') {
    d.setUTCMinutes(0, 0, 0);
  } else {
    d.setUTCHours(0, 0, 0, 0);
  }
  return d;
}

function addDays(date, days) {
  return new Date(date.getTime() + days * 86400000);
}

async function upsertBucket(granularity, bucketStart, expiresAt, sample, instanceId) {
  const setMin = {};
  const setMax = {};
  const inc = {
    sampleCount: 1,
    httpRequests: sample.httpRequests || 0,
    httpErrors: sample.httpErrors || 0,
    httpLatencySumMs: sample.httpLatencySumMs || 0,
    mongoOps: sample.mongoOps || 0,
    liveComments: sample.liveComments || 0,
    liveDiscarded: sample.liveDiscarded || 0,
    liveReservations: sample.liveReservations || 0,
    transferBytesOut: sample.transferBytesOut || 0,
  };

  for (const [field, val] of [
    ['cpuPercent', sample.cpuPercent],
    ['rssMb', sample.rssMb],
    ['heapMb', sample.heapMb],
    ['elDelayMs', sample.elDelayMs],
  ]) {
    if (typeof val === 'number' && Number.isFinite(val)) {
      setMin[`${field}.min`] = val;
      setMax[`${field}.max`] = val;
      inc[`${field}.sum`] = val;
    }
  }

  if (typeof sample.httpLatencyMaxMs === 'number') setMax.httpLatencyMaxMs = sample.httpLatencyMaxMs;
  if (typeof sample.socketActiveMax === 'number') setMax.socketActiveMax = sample.socketActiveMax;
  if (typeof sample.liveActiveMax === 'number') setMax.liveActiveMax = sample.liveActiveMax;

  await InfraTelemetryBucket.findOneAndUpdate(
    { granularity, bucketStart, instanceId },
    {
      $setOnInsert: { granularity, bucketStart, instanceId, expiresAt, interruptedGap: Boolean(sample.interruptedGap) },
      $inc: inc,
      ...(Object.keys(setMin).length ? { $min: setMin } : {}),
      ...(Object.keys(setMax).length ? { $max: setMax } : {}),
    },
    { upsert: true },
  );
  totalWritesCount += 1;
}

let previousTotals = {};
async function flushCurrentSnapshot() {
  if (!config.persistenceEnabled()) {
    return { persisted: false, reason: 'env_disabled' };
  }
  if (inFlightFlush) {
    return { persisted: false, reason: 'flush_in_progress' };
  }
  inFlightFlush = true;
  try {
  const cfg = await retentionService.getRetentionConfig();
  if (!cfg.persistenceEnabled) return { persisted: false, reason: 'persistence_disabled' };

  const proc = processCollector.snapshot();
  const http = httpCollector.snapshot();
  const sock = socketCollector.snapshot();
  const db = await mongoCollector.snapshot();
  const live = liveCollector.snapshot();

  // Los buckets suman incrementos, nunca el acumulado completo del proceso.
  const totals = {
    httpRequests: http.commercial?.total || 0,
    httpErrors: http.commercial?.status?.s5xx || 0,
    httpLatencySumMs: httpCollector.commercial.histogram.sum,
    mongoOps: db.observedByMio?.totalOps || 0,
    liveComments: liveCollector.commentsTotal,
    liveDiscarded: liveCollector.discardedTotal,
    liveReservations: liveCollector.reservationsTotal,
    transferBytesOut: http.commercial?.bytesOut || 0,
  };
  const increments = Object.fromEntries(Object.entries(totals).map(([key, value]) =>
    [key, value >= (previousTotals[key] || 0) ? value - (previousTotals[key] || 0) : value]));

  const sample = {
    capturedAt: new Date(),
    cpuPercent: proc.nodeProcess?.latest?.cpuPercent ?? null,
    rssMb: proc.nodeProcess?.latest?.rssMb ?? null,
    heapMb: proc.nodeProcess?.latest?.heapUsedMb ?? null,
    elDelayMs: proc.nodeProcess?.latest?.eventLoopDelayP95Ms ?? null,
    ...increments,
    httpLatencyMaxMs: http.commercial?.latency?.maxMs || 0,
    socketActiveMax: sock.activeConnections || 0,
    liveActiveMax: live.globalStats?.active || 0,
  };

  if (mongoose.connection.readyState !== 1) {
    if (pendingBuffer.length >= MAX_BUFFER) {
      pendingBuffer.shift();
    }
    pendingBuffer.push(sample);
    previousTotals = totals;
    return { persisted: false, buffered: pendingBuffer.length, reason: 'db_disconnected' };
  }

  const t0 = performance.now();
  const instanceId = config.INSTANCE_ID || 'local';
  const toFlush = [...pendingBuffer.splice(0, MAX_BUFFER), sample];

  for (const s of toFlush) {
    const dt = s.capturedAt;
    await Promise.all([
      upsertBucket('minute', floorBucket(dt, 'minute'), addDays(dt, cfg.minuteRetentionDays || 3), s, instanceId),
      upsertBucket('hour', floorBucket(dt, 'hour'), addDays(dt, cfg.hourRetentionDays || 30), s, instanceId),
      upsertBucket('day', floorBucket(dt, 'day'), addDays(dt, cfg.dayRetentionDays || 365), s, instanceId),
    ]);
  }

  previousTotals = totals;
  await InfraRetentionConfig.findOneAndUpdate(
    { configKey: 'default' },
    { $set: { lastPersistedAt: new Date(), configKey: 'default' } },
    { upsert: true },
  );

  // Si se acerca al presupuesto (>=90%), ejecutar poda acotada de telemetría expirada/minuto
  const storage = await retentionService.measureTelemetryStorage(false);
  if (storage.usedPercent !== null && storage.usedPercent >= 90) {
    await retentionService.cleanupExpiredTelemetry({ aggressive: true });
  }

  lastFlushDurationMs = Math.round((performance.now() - t0) * 1000) / 1000;
  return { persisted: true, flushedSamples: toFlush.length, durationMs: lastFlushDurationMs };
  } finally {
    inFlightFlush = false;
  }
}

async function persistIncidentTransition(incident) {
  if (!config.persistenceEnabled()) return false;
  if (mongoose.connection.readyState !== 1 || !incident) return false;
  try {
    await InfraIncidentRecord.findOneAndUpdate(
      { incidentId: incident.id },
      {
        $set: {
          ruleId: incident.ruleId,
          category: incident.category,
          severity: incident.severity,
          title: incident.title,
          startedAt: new Date(incident.startedAt),
          lastDetectedAt: new Date(incident.lastDetectedAt),
          triggerMetric: incident.triggerMetric,
          observedValue: incident.observedValue,
          threshold: incident.threshold,
          unit: incident.unit,
          affectedContext: incident.affectedContext,
          state: incident.state,
          repeatCount: incident.repeatCount,
          recommendation: incident.recommendation,
          instanceId: config.INSTANCE_ID || 'local',
          resolvedAt: incident.resolvedAt ? new Date(incident.resolvedAt) : null,
          resolutionType: incident.resolutionType || null,
          expiresAt: addDays(new Date(), 180),
        },
      },
      { upsert: true },
    );
    return true;
  } catch {
    return false;
  }
}

async function recoverOpenIncidents() {
  if (mongoose.connection.readyState !== 1) return [];
  try {
    return await InfraIncidentRecord.find({ state: { $ne: 'resolved' } }).sort({ lastDetectedAt: -1 }).limit(100).lean();
  } catch {
    return [];
  }
}

async function persistLiveSummary(summary = {}) {
  if (!config.persistenceEnabled()) return false;
  if (mongoose.connection.readyState !== 1 || !summary.correlationId) return false;
  try {
    await InfraLiveSummary.findOneAndUpdate(
      { correlationId: summary.correlationId },
      {
        $set: {
          liveId: String(summary.liveId || '').slice(0, 64),
          providerMode: String(summary.providerMode || 'simulated').slice(0, 32),
          startedAt: summary.startedAt ? new Date(summary.startedAt) : new Date(),
          endedAt: summary.endedAt ? new Date(summary.endedAt) : null,
          durationSec: Number(summary.durationSec) || 0,
          commentsReceived: Number(summary.commentsReceived) || 0,
          commentsProcessed: Number(summary.commentsProcessed) || 0,
          eventsRejected: Number(summary.eventsRejected) || 0,
          reservationsConfirmed: Number(summary.reservationsConfirmed) || 0,
          reconnects: Number(summary.reconnects) || 0,
          errors: Number(summary.errors) || 0,
          avgProcessingMs: summary.avgProcessingMs ?? null,
          estimatedTransferBytes: Number(summary.estimatedTransferBytes) || 0,
          endReason: String(summary.endReason || '').slice(0, 120),
          endCategory: ['normal', 'interrupted_restart', 'provider_error', 'active'].includes(summary.endCategory)
            ? summary.endCategory
            : 'normal',
          expiresAt: addDays(new Date(), 90),
        },
      },
      { upsert: true },
    );
    return true;
  } catch {
    return false;
  }
}

function chooseResolution(rangeDays) {
  if (rangeDays <= 3) return 'minute';
  if (rangeDays <= 30) return 'hour';
  return 'day';
}

async function getRetentionDashboard(rangeDaysRaw = 7) {
  const rangeDays = Math.min(365, Math.max(1, Number(rangeDaysRaw) || 7));
  const resolution = chooseResolution(rangeDays);
  const [cfg, storage, liveSummaries, oldestBucket] = await Promise.all([
    retentionService.getRetentionConfig(),
    retentionService.measureTelemetryStorage(),
    mongoose.connection.readyState === 1
      ? InfraLiveSummary.find({}).sort({ startedAt: -1 }).limit(20).lean()
      : Promise.resolve([]),
    mongoose.connection.readyState === 1
      ? InfraTelemetryBucket.findOne({}, { bucketStart: 1 }).sort({ bucketStart: 1 }).lean()
      : Promise.resolve(null),
  ]);

  const since = new Date(Date.now() - rangeDays * 86400000);
  const buckets =
    mongoose.connection.readyState === 1
      ? await InfraTelemetryBucket.find({ granularity: resolution, bucketStart: { $gte: since } })
          .sort({ bucketStart: 1 })
          .limit(240)
          .lean()
      : [];

  const series = buckets.map((b) => ({
    label: new Date(b.bucketStart).toISOString().slice(0, 16),
    samples: b.sampleCount,
    avgRssMb: b.sampleCount > 0 && b.rssMb?.sum ? Math.round((b.rssMb.sum / b.sampleCount) * 100) / 100 : null,
    maxRssMb: b.rssMb?.max ?? null,
    avgCpuPercent: b.sampleCount > 0 && b.cpuPercent?.sum ? Math.round((b.cpuPercent.sum / b.sampleCount) * 100) / 100 : null,
    httpRequests: b.httpRequests,
    interruptedGap: Boolean(b.interruptedGap),
  }));

  return {
    updatedAt: new Date().toISOString(),
    rangeDays,
    resolution,
    config: cfg,
    storage,
    oldestRecordAt: oldestBucket?.bucketStart || null,
    liveSummaries,
    projections: retentionService.projectTelemetryStorage(cfg),
    overhead: {
      totalWritesInSession: totalWritesCount,
      lastFlushDurationMs,
      pendingBufferedSamples: pendingBuffer.length,
    },
    series,
  };
}

let periodicTimer = null;

function startPeriodicPersistence(intervalMs = 60000) {
  if (!config.persistenceEnabled() || periodicTimer || process.env.NODE_ENV === 'test' || process.env.NODE_TEST_CONTEXT) return false;
  const safeMs = Math.max(15000, Number(intervalMs) || 60000);
  periodicTimer = setInterval(() => {
    flushCurrentSnapshot().catch(() => {});
  }, safeMs);
  if (periodicTimer.unref) periodicTimer.unref();
  return true;
}

function stopPeriodicPersistence() {
  if (!periodicTimer) return false;
  clearInterval(periodicTimer);
  periodicTimer = null;
  return true;
}

module.exports = {
  chooseResolution,
  flushCurrentSnapshot,
  persistIncidentTransition,
  recoverOpenIncidents,
  persistLiveSummary,
  getRetentionDashboard,
  startPeriodicPersistence,
  stopPeriodicPersistence,
};
