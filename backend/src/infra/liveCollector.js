const { randomUUID } = require('node:crypto');
const config = require('./config');
const { LatencyHistogram } = require('./histogram');
const { RingBuffer } = require('./ringBuffer');
const { eulerCollector } = require('./eulerCollector');

const MAX_RECENT_CAPTURES = 50;
const MAX_TIMELINE_EVENTS = 25;
const MAX_GLOBAL_SERIES = 60;

// Límites efectivos del código fuente (no modificar ni duplicar valores distintos)
const CODE_LIMITS = Object.freeze({
  maxCapturesPerProcessNormal: 50,
  maxCapturesPerProcessObservationOnly: 1,
  maxSocketClients: 100,
  maxEventsPerSecond: 20,
  maxPendingQueue: 20,
  maxSeenIds: 5000,
  maxCatalogProductsPerLive: 100,
  maxConnectionAttempts: 3,
  maxEffectiveReconnects: 2,
});

function createCaptureRecord({ liveId, sellerId, businessName, captureMode, providerMode }) {
  const now = new Date().toISOString();
  return {
    correlationId: `live-${randomUUID().slice(0, 12)}`,
    liveId: String(liveId),
    sellerId: String(sellerId),
    businessName: businessName || `Negocio ${String(sellerId).slice(-4)}`,
    captureMode: captureMode || 'normal',
    providerMode: providerMode || 'simulated',
    providerState: 'connecting',
    status: 'connecting', // connecting | connected | reconnecting | disconnected | interrupted | ended
    closeReason: null,
    requestedAt: now,
    connectStartedAt: Date.now(),
    connectedAt: null,
    connectDurationMs: null,
    startedAt: now,
    endedAt: null,
    lastActivityAt: now,
    lastEventAt: null,
    attempts: 1,
    reconnects: 0,
    disconnects: 0,
    disconnectedAtMs: null,
    disconnectedDurationMs: 0,
    // Integridad de eventos (mutuamente excluyentes para reconciliación)
    eventsReceived: 0,
    commentsReceived: 0,
    commentsNormalized: 0,
    eventsPending: 0,
    eventsInProcessing: 0,
    eventsCompleted: 0,
    eventsDroppedLocal: 0,
    eventsRejectedByLimits: 0,
    eventsDuplicated: 0,
    eventsFailed: 0,
    // Colas y latencias
    currentQueueDepth: 0,
    maxQueueDepth: 0,
    queueWaitHistogram: new LatencyHistogram(256),
    processingHistogram: new LatencyHistogram(256),
    rateWindow: { secondKey: Math.floor(Date.now() / 1000), count: 0 },
    peakCommentsPerSec: 0,
    // Procesamiento comercial (mutuamente excluyente por comentario)
    commercial: {
      codesRecognized: 0,
      commentsWithoutCode: 0,
      nonexistentCodes: 0,
      ambiguousCodes: 0,
      outOfStock: 0,
      reservationRequests: 0,
      reservationsAutoConfirmed: 0,
      reservationsPendingApproval: 0,
      reservationsRejected: 0,
      duplicatesPrevented: 0,
      inventoryErrors: 0,
      processingErrors: 0,
    },
    // Recursos observables
    resources: {
      seenCount: 0,
      commentsBufferCount: 0,
      catalogProductsCount: 0,
      pendingTasks: 0,
      payloadBytesObserved: 0,
    },
    // Línea de tiempo operativa (acotada)
    timeline: [{ at: now, event: 'capture_requested', detail: `Modo ${captureMode} · proveedor ${providerMode}` }],
    milestones: {
      firstComment: false,
      firstCode: false,
      firstReservation: false,
    },
  };
}

function addTimeline(cap, event, detail = '') {
  if (cap.timeline.length >= MAX_TIMELINE_EVENTS) cap.timeline.shift();
  cap.timeline.push({ at: new Date().toISOString(), event, detail });
}

function computeHealth(cap) {
  if (cap.status === 'ended') return 'ended';
  if (cap.status === 'interrupted') return 'provider_unavailable';
  if (cap.status === 'reconnecting') return 'reconnecting';
  if (cap.status === 'disconnected') return 'provider_unavailable';
  if (cap.currentQueueDepth >= Math.floor(CODE_LIMITS.maxPendingQueue * 0.8)) return 'queue_near_limit';
  if (cap.eventsRejectedByLimits > 0) return 'degraded_processing';
  if (cap.eventsDroppedLocal > 0 && cap.eventsFailed > 0) return 'events_dropped';
  if (cap.status === 'connected') return 'stable';
  if (cap.status === 'connecting') return 'reconnecting';
  return 'unknown';
}

function summarizeCapture(cap) {
  const endMs = cap.endedAt ? new Date(cap.endedAt).getTime() : Date.now();
  const durationSec = Math.max(0, Math.floor((endMs - new Date(cap.startedAt).getTime()) / 1000));
  const mins = Math.max(1 / 60, durationSec / 60);
  const cpm = Math.round((cap.commentsReceived / mins) * 100) / 100;
  const reconciled =
    cap.eventsPending +
    cap.eventsInProcessing +
    cap.eventsCompleted +
    cap.eventsDroppedLocal +
    cap.eventsRejectedByLimits +
    cap.eventsDuplicated +
    cap.eventsFailed;

  return {
    correlationId: cap.correlationId,
    liveId: cap.liveId,
    businessName: cap.businessName,
    captureMode: cap.captureMode,
    providerMode: cap.providerMode,
    providerState: cap.providerState,
    status: cap.status,
    health: computeHealth(cap),
    closeReason: cap.closeReason,
    startedAt: cap.startedAt,
    endedAt: cap.endedAt,
    lastActivityAt: cap.lastActivityAt,
    durationSeconds: durationSec,
    connectDurationMs: cap.connectDurationMs,
    attempts: cap.attempts,
    reconnects: cap.reconnects,
    disconnects: cap.disconnects,
    disconnectedDurationMs: cap.disconnectedDurationMs,
    events: {
      received: cap.eventsReceived,
      commentsReceived: cap.commentsReceived,
      commentsNormalized: cap.commentsNormalized,
      pending: cap.eventsPending,
      inProcessing: cap.eventsInProcessing,
      completed: cap.eventsCompleted,
      droppedLocal: cap.eventsDroppedLocal,
      rejectedByLimits: cap.eventsRejectedByLimits,
      duplicated: cap.eventsDuplicated,
      failed: cap.eventsFailed,
      reconciledTotal: reconciled,
      reconciledOk: cap.eventsReceived === reconciled,
      commentsPerMinute: cpm,
      peakCommentsPerSec: cap.peakCommentsPerSec,
      currentQueueDepth: cap.currentQueueDepth,
      maxQueueDepth: cap.maxQueueDepth,
      queueWait: cap.queueWaitHistogram.summary(),
      processing: cap.processingHistogram.summary(),
    },
    commercial: { ...cap.commercial },
    resources: { ...cap.resources },
    timeline: [...cap.timeline],
  };
}

class LiveCollector {
  constructor() {
    this.activeCaptures = new Map(); // key: `${sellerId}:${liveId}`
    this.recentCaptures = new RingBuffer(MAX_RECENT_CAPTURES);
    this.peakConcurrency = 0;
    this.discardedTotal = 0;
    this.commentsTotal = 0;
    this.reservationsTotal = 0;
    this.globalSeries = new RingBuffer(MAX_GLOBAL_SERIES);
    this.currentMinute = null;
  }

  _key(sellerId, liveId) {
    return `${String(sellerId)}:${String(liveId)}`;
  }

  _touchMinute({ comments = 0, reservations = 0, errors = 0, reconnects = 0, dropped = 0, maxQueue = 0 } = {}) {
    const minuteKey = new Date().toISOString().slice(11, 16);
    if (!this.currentMinute || this.currentMinute.label !== minuteKey) {
      this.currentMinute = {
        label: minuteKey,
        activeLives: this.activeCaptures.size,
        comments: 0,
        reservations: 0,
        errors: 0,
        reconnects: 0,
        dropped: 0,
        maxQueueDepth: 0,
      };
      this.globalSeries.push(this.currentMinute);
    }
    this.currentMinute.activeLives = this.activeCaptures.size;
    this.currentMinute.comments += comments;
    this.currentMinute.reservations += reservations;
    this.currentMinute.errors += errors;
    this.currentMinute.reconnects += reconnects;
    this.currentMinute.dropped += dropped;
    this.discardedTotal += dropped;
    this.commentsTotal += comments;
    this.reservationsTotal += reservations;
    if (maxQueue > this.currentMinute.maxQueueDepth) this.currentMinute.maxQueueDepth = maxQueue;
  }

  onConnectRequested({ liveId, sellerId, businessName, captureMode, providerMode, hasSigner = false }) {
    if (!config.isEnabled()) return null;
    const k = this._key(sellerId, liveId);
    let cap = this.activeCaptures.get(k);
    if (!cap) {
      cap = createCaptureRecord({ liveId, sellerId, businessName, captureMode, providerMode });
      this.activeCaptures.set(k, cap);
      if (this.activeCaptures.size > this.peakConcurrency) {
        this.peakConcurrency = this.activeCaptures.size;
      }
      addTimeline(cap, 'connection_started', 'Iniciando conexión con proveedor');
    } else {
      cap.attempts++;
      cap.reconnects++;
      cap.status = 'reconnecting';
      cap.providerState = 'connecting';
      cap.connectStartedAt = Date.now();
      if (cap.disconnectedAtMs) {
        cap.disconnectedDurationMs += Math.max(0, Date.now() - cap.disconnectedAtMs);
        cap.disconnectedAtMs = null;
      }
      addTimeline(cap, 'reconnected', `Intento #${cap.attempts}`);
      this._touchMinute({ reconnects: 1 });
    }
    if (providerMode === 'tiktok') {
      eulerCollector.recordAttempt({ hasSigner, isReconnect: cap.attempts > 1 });
    }
    cap.lastActivityAt = new Date().toISOString();
    return cap.correlationId;
  }

  onConnected({ liveId, sellerId, roomId = null, catalogProductsCount = 0 }) {
    if (!config.isEnabled()) return;
    const cap = this.activeCaptures.get(this._key(sellerId, liveId));
    if (!cap) return;
    const now = Date.now();
    cap.connectDurationMs = cap.connectStartedAt ? Math.max(0, now - cap.connectStartedAt) : null;
    cap.connectedAt = new Date(now).toISOString();
    cap.status = 'connected';
    cap.providerState = 'connected';
    cap.resources.catalogProductsCount = catalogProductsCount;
    cap.lastActivityAt = cap.connectedAt;
    addTimeline(cap, 'connection_established', roomId ? `Sala ${String(roomId).slice(-6)}` : 'Conectado');
    if (cap.providerMode === 'tiktok') {
      eulerCollector.recordSuccess({ roomId, durationMs: cap.connectDurationMs });
    }
    this._touchMinute({});
  }

  onConnectFailed({ liveId, sellerId, errorCode = 'CONNECTION_FAILED' }) {
    if (!config.isEnabled()) return;
    const cap = this.activeCaptures.get(this._key(sellerId, liveId));
    if (!cap) return;
    cap.status = 'interrupted';
    cap.providerState = 'error';
    cap.closeReason = errorCode;
    cap.lastActivityAt = new Date().toISOString();
    addTimeline(cap, 'disconnected', `Fallo de conexión: ${errorCode}`);
    if (cap.providerMode === 'tiktok') {
      eulerCollector.recordError({ code: errorCode });
    }
    this._touchMinute({ errors: 1 });
  }

  onEventReceived({ liveId, sellerId, type = 'comment', payloadBytes = 0 }) {
    if (!config.isEnabled()) return null;
    const cap = this.activeCaptures.get(this._key(sellerId, liveId));
    if (!cap) return null;
    cap.eventsReceived++;
    cap.eventsPending++;
    cap.currentQueueDepth++;
    if (cap.currentQueueDepth > cap.maxQueueDepth) cap.maxQueueDepth = cap.currentQueueDepth;
    cap.resources.payloadBytesObserved += payloadBytes;
    const nowIso = new Date().toISOString();
    cap.lastActivityAt = nowIso;
    cap.lastEventAt = nowIso;

    if (type === 'comment') {
      cap.commentsReceived++;
      const sec = Math.floor(Date.now() / 1000);
      if (cap.rateWindow.secondKey !== sec) {
        cap.rateWindow = { secondKey: sec, count: 1 };
      } else {
        cap.rateWindow.count++;
      }
      if (cap.rateWindow.count > cap.peakCommentsPerSec) {
        cap.peakCommentsPerSec = cap.rateWindow.count;
      }
      if (!cap.milestones.firstComment) {
        cap.milestones.firstComment = true;
        addTimeline(cap, 'first_comment_received', 'Primer comentario observado');
      }
      this._touchMinute({ comments: 1, maxQueue: cap.currentQueueDepth });
    } else {
      this._touchMinute({ maxQueue: cap.currentQueueDepth });
    }
    return { enqueuedAt: performance.now() };
  }

  onEventRejectedByLimit({ liveId, sellerId }) {
    if (!config.isEnabled()) return;
    const cap = this.activeCaptures.get(this._key(sellerId, liveId));
    if (!cap) return;
    cap.eventsReceived++;
    cap.eventsRejectedByLimits++;
    this._touchMinute({ dropped: 1 });
  }

  onEventStartProcessing({ liveId, sellerId, enqueuedAt }) {
    if (!config.isEnabled()) return performance.now();
    const cap = this.activeCaptures.get(this._key(sellerId, liveId));
    if (cap) {
      cap.eventsPending = Math.max(0, cap.eventsPending - 1);
      cap.eventsInProcessing++;
      cap.currentQueueDepth = Math.max(0, cap.currentQueueDepth - 1);
      if (Number.isFinite(enqueuedAt)) {
        cap.queueWaitHistogram.record(performance.now() - enqueuedAt);
      }
    }
    return performance.now();
  }

  onEventFinished({
    liveId,
    sellerId,
    startedAt,
    type = 'comment',
    terminal = 'completed', // completed | duplicated | dropped_local | failed
    outcome = null, // confirmed | pending | general | consulta | negacion | inexistente | ambigua | agotado | duplicada | error
    seenCount = 0,
    commentsBufferCount = 0,
    pendingTasks = 0,
  }) {
    if (!config.isEnabled()) return;
    const cap = this.activeCaptures.get(this._key(sellerId, liveId));
    if (!cap) return;
    cap.eventsInProcessing = Math.max(0, cap.eventsInProcessing - 1);
    if (Number.isFinite(startedAt)) {
      cap.processingHistogram.record(performance.now() - startedAt);
    }
    cap.resources.seenCount = seenCount;
    cap.resources.commentsBufferCount = commentsBufferCount;
    cap.resources.pendingTasks = pendingTasks;
    cap.lastActivityAt = new Date().toISOString();

    if (terminal === 'duplicated') {
      cap.eventsDuplicated++;
      return;
    }
    if (terminal === 'dropped_local') {
      cap.eventsDroppedLocal++;
      this._touchMinute({ dropped: 1 });
      return;
    }
    if (terminal === 'failed') {
      cap.eventsFailed++;
      cap.commercial.processingErrors++;
      this._touchMinute({ errors: 1 });
      return;
    }

    cap.eventsCompleted++;
    if (type !== 'comment') return;
    cap.commentsNormalized++;

    if (['general', 'consulta', 'negacion'].includes(outcome)) {
      cap.commercial.commentsWithoutCode++;
    } else if (outcome === 'inexistente') {
      cap.commercial.nonexistentCodes++;
    } else if (outcome === 'ambigua') {
      cap.commercial.ambiguousCodes++;
    } else if (outcome === 'agotado') {
      cap.commercial.codesRecognized++;
      cap.commercial.outOfStock++;
      if (!cap.milestones.firstCode) {
        cap.milestones.firstCode = true;
        addTimeline(cap, 'first_code_detected', 'Primer código detectado');
      }
    } else if (outcome === 'duplicada') {
      cap.commercial.codesRecognized++;
      cap.commercial.duplicatesPrevented++;
    } else if (outcome === 'pending' || outcome === 'confirmed') {
      cap.commercial.codesRecognized++;
      cap.commercial.reservationRequests++;
      if (!cap.milestones.firstCode) {
        cap.milestones.firstCode = true;
        addTimeline(cap, 'first_code_detected', 'Primer código detectado');
      }
      if (outcome === 'confirmed') {
        cap.commercial.reservationsAutoConfirmed++;
        if (!cap.milestones.firstReservation) {
          cap.milestones.firstReservation = true;
          addTimeline(cap, 'first_reservation_confirmed', 'Primera reserva confirmada');
        }
      } else {
        cap.commercial.reservationsPendingApproval++;
      }
      this._touchMinute({ reservations: 1 });
    }
  }

  onReservationDecision({ liveId, sellerId, action }) {
    if (!config.isEnabled()) return;
    const cap = this.activeCaptures.get(this._key(sellerId, liveId));
    if (!cap) return;
    if (action === 'rechazar') cap.commercial.reservationsRejected++;
  }

  onDisconnected({ liveId, sellerId, reason = 'disconnected', ended = false }) {
    if (!config.isEnabled()) return;
    const k = this._key(sellerId, liveId);
    const cap = this.activeCaptures.get(k);
    if (!cap) return;
    const nowIso = new Date().toISOString();
    cap.lastActivityAt = nowIso;
    cap.closeReason = reason;

    if (ended) {
      cap.status = 'ended';
      cap.providerState = 'ended';
      cap.endedAt = nowIso;
      addTimeline(cap, 'ended', `Finalizado (${reason})`);
      this.activeCaptures.delete(k);
      this.recentCaptures.push(summarizeCapture(cap));
    } else {
      cap.disconnects++;
      cap.status = reason === 'CAPTURE_ERROR' || reason === 'connection_lost' ? 'interrupted' : 'disconnected';
      cap.providerState = 'disconnected';
      cap.disconnectedAtMs = Date.now();
      addTimeline(cap, 'disconnected', reason);
      if (reason === 'disconnected' || reason === 'manual_disconnect') {
        cap.endedAt = nowIso;
        this.activeCaptures.delete(k);
        this.recentCaptures.push(summarizeCapture(cap));
      }
    }
    this._touchMinute({});
  }

  snapshot({ modeFilter = '', statusFilter = '', providerFilter = '', search = '' } = {}) {
    if (!config.isEnabled()) return { enabled: false, available: false };

    const active = [...this.activeCaptures.values()].map(summarizeCapture);
    const recent = this.recentCaptures.toArray();
    const all = [...active, ...recent.reverse()];

    const filtered = all.filter((c) => {
      if (statusFilter && c.status !== statusFilter) return false;
      if (providerFilter && c.providerMode !== providerFilter) return false;
      if (modeFilter && c.captureMode !== modeFilter) return false;
      if (search && !c.businessName.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });

    const countByStatus = (st) => active.filter((c) => c.status === st).length;
    const totalPending = active.reduce((a, c) => a + c.events.pending, 0);
    const connectTimes = all.map((c) => c.connectDurationMs).filter((v) => typeof v === 'number');
    const avgConnectMs = connectTimes.length
      ? Math.round(connectTimes.reduce((a, b) => a + b, 0) / connectTimes.length)
      : null;
    const durations = all.map((c) => c.durationSeconds).filter((v) => typeof v === 'number');
    const avgDurationSec = durations.length
      ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
      : null;

    const series = this.globalSeries.toArray();
    const lastMin = series[series.length - 1];

    return {
      enabled: true,
      available: true,
      instanceId: config.INSTANCE_ID,
      updatedAt: new Date().toISOString(),
      historyLostOnRestart: true,
      globalStats: {
        active: countByStatus('connected'),
        connecting: countByStatus('connecting'),
        reconnecting: countByStatus('reconnecting'),
        interrupted: active.filter((c) => c.status === 'interrupted').length + recent.filter((c) => c.status === 'interrupted').length,
        ended: recent.filter((c) => c.status === 'ended').length,
        peakConcurrency: this.peakConcurrency,
        commentsPerSec: lastMin ? Math.round((lastMin.comments / 60) * 100) / 100 : 0,
        commentsPerMin: lastMin ? lastMin.comments : 0,
        reservationsPerMin: lastMin ? lastMin.reservations : 0,
        errorsPerMin: lastMin ? lastMin.errors : 0,
        pendingEvents: totalPending,
        avgConnectMs,
        avgDurationSeconds: avgDurationSec,
        withIncidents: all.filter((c) => !['stable', 'ended'].includes(c.health)).length,
      },
      limits: {
        ...CODE_LIMITS,
        validatedCapacityStatus: 'Capacidad real pendiente de pruebas de carga',
        note: 'Los límites configurados (50 normal / 1 observationOnly) son topes por proceso, no capacidad demostrada.',
      },
      euler: eulerCollector.snapshot(),
      tiktokLossNote: 'Nunca se afirma cero pérdida en TikTok: solo se miden eventos recibidos por MIO.',
      series,
      captures: filtered,
      totalCaptures: filtered.length,
    };
  }

  reset() {
    this.activeCaptures.clear();
    this.recentCaptures.clear();
    this.peakConcurrency = 0;
    this.discardedTotal = 0;
    this.commentsTotal = 0;
    this.reservationsTotal = 0;
    this.globalSeries.clear();
    this.currentMinute = null;
    eulerCollector.reset();
  }
}

module.exports = { LiveCollector, liveCollector: new LiveCollector(), CODE_LIMITS };
