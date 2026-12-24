const config = require('./config');

class EulerCollector {
  constructor() {
    this.signRequests = 0;
    this.connectionAttempts = 0;
    this.reconnections = 0;
    this.identityLookups = 0;
    this.otherRequests = 0;
    this.successes = 0;
    this.errors = 0;
    this.timeouts = 0;
    this.rateLimit429 = 0;
    this.uniqueRooms = new Set();
    this.connectionDurationsMs = [];
  }

  recordAttempt({ hasSigner = false, isReconnect = false } = {}) {
    if (!config.isEnabled()) return;
    this.connectionAttempts++;
    if (isReconnect) this.reconnections++;
    if (hasSigner) this.signRequests++;
  }

  recordSuccess({ roomId = null, durationMs = null } = {}) {
    if (!config.isEnabled()) return;
    this.successes++;
    if (roomId && this.uniqueRooms.size < 500) {
      this.uniqueRooms.add(String(roomId));
    }
    if (Number.isFinite(durationMs) && durationMs >= 0) {
      if (this.connectionDurationsMs.length >= 200) this.connectionDurationsMs.shift();
      this.connectionDurationsMs.push(Math.round(durationMs));
    }
  }

  recordError({ code = '' } = {}) {
    if (!config.isEnabled()) return;
    this.errors++;
    if (code === 'TIMEOUT') this.timeouts++;
    if (code === 'RATE_LIMITED') this.rateLimit429++;
  }

  snapshot() {
    if (!config.isEnabled()) return { enabled: false, available: false };
    const avgConnMs = this.connectionDurationsMs.length
      ? Math.round(this.connectionDurationsMs.reduce((a, b) => a + b, 0) / this.connectionDurationsMs.length)
      : null;

    return {
      enabled: true,
      available: true,
      observedByMio: {
        signRequests: this.signRequests,
        connectionAttempts: this.connectionAttempts,
        reconnections: this.reconnections,
        identityLookups: this.identityLookups,
        otherRequests: this.otherRequests,
        successes: this.successes,
        errors: this.errors,
        timeouts: this.timeouts,
        rateLimit429: this.rateLimit429,
        uniqueRoomsCount: this.uniqueRooms.size,
        avgConnectionEstablishMs: avgConnMs,
      },
      sdkInternalUnobservable: true,
      potentiallyBillableCalls: this.signRequests + this.identityLookups,
      providerConfirmedBilling: null,
      providerConfirmedStatus: 'NO_DISPONIBLE',
      behaviorNotes: {
        commentsTriggerExternalCalls: false,
        reconnectionsTriggerNewCalls: true,
        summary: 'Recibir comentarios sobre un stream abierto es local; conectar o reconectar genera llamadas de firma/conexión.',
      },
    };
  }

  reset() {
    this.signRequests = 0;
    this.connectionAttempts = 0;
    this.reconnections = 0;
    this.identityLookups = 0;
    this.otherRequests = 0;
    this.successes = 0;
    this.errors = 0;
    this.timeouts = 0;
    this.rateLimit429 = 0;
    this.uniqueRooms.clear();
    this.connectionDurationsMs = [];
  }
}

module.exports = { EulerCollector, eulerCollector: new EulerCollector() };
