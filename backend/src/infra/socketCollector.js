const config = require('./config');

const REASON_MAP = new Set([
  'client namespace disconnect',
  'server namespace disconnect',
  'transport close',
  'ping timeout',
  'transport error',
]);

function normalizeReason(reason) {
  return REASON_MAP.has(reason) ? reason : 'other';
}

function estimateBytes(args) {
  try {
    return Buffer.byteLength(JSON.stringify(args || []));
  } catch {
    return 0;
  }
}

class SocketCollector {
  constructor() {
    this.observed = new WeakSet();
    this.configuredLimit = 100;
    this.namespaceMounted = false;
    this.activeSockets = new Map(); // socketId -> { userId, role }
    this.peakConnections = 0;
    this.disconnects = 0;
    this.reconnects = 0;
    this.rejectedAttempts = 0;
    this.eventsIn = 0;
    this.eventsOut = 0;
    this.bytesIn = 0;
    this.bytesOut = 0;
    this.snapshotsGenerated = 0;
    this.snapshotsReused = 0;
    this.invalidations = 0;
    this.emissionsCount = 0;
    this.disconnectReasons = {
      'client namespace disconnect': 0,
      'server namespace disconnect': 0,
      'transport close': 0,
      'ping timeout': 0,
      'transport error': 0,
      other: 0,
    };
    this.recentDisconnects = new Map(); // userId -> timestamp (acotado)
    this.updateIntervalMs = 2000;
  }

  observe(io, { limit = 100, updateIntervalMs = 2000 } = {}) {
    if (!io || this.observed.has(io)) return;
    this.observed.add(io);
    this.namespaceMounted = true;
    this.configuredLimit = limit;
    this.updateIntervalMs = updateIntervalMs;

    io.engine?.on('connection_error', () => {
      if (!config.isEnabled()) return;
      this.rejectedAttempts++;
    });

    io.on('connection', (socket) => {
      if (!config.isEnabled()) return;
      const userId = socket.data?.user?._id ? String(socket.data.user._id) : null;
      const role = socket.data?.user?.rol || 'vendedor';
      this.onConnect(socket.id, userId, role);

      socket.onAny((_event, ...args) => {
        if (!config.isEnabled()) return;
        this.eventsIn++;
        this.bytesIn += estimateBytes(args);
      });

      const origEmit = socket.emit;
      const collector = this;
      socket.emit = function (event, ...args) {
        if (config.isEnabled() && !['newListener', 'removeListener'].includes(event)) {
          collector.eventsOut++;
          collector.bytesOut += estimateBytes(args);
        }
        return origEmit.apply(this, [event, ...args]);
      };

      socket.on('disconnect', (reason) => {
        if (!config.isEnabled()) return;
        this.onDisconnect(socket.id, reason);
      });
    });
  }

  onConnect(socketId, userId, role = 'vendedor') {
    this.activeSockets.set(socketId, { userId, role });
    if (this.activeSockets.size > this.peakConnections) {
      this.peakConnections = this.activeSockets.size;
    }
    if (userId) {
      const lastDisc = this.recentDisconnects.get(userId);
      if (lastDisc && Date.now() - lastDisc <= 120000) {
        this.reconnects++;
        this.recentDisconnects.delete(userId);
      }
    }
  }

  onDisconnect(socketId, reason) {
    const info = this.activeSockets.get(socketId);
    this.activeSockets.delete(socketId);
    this.disconnects++;
    const norm = normalizeReason(reason);
    this.disconnectReasons[norm] = (this.disconnectReasons[norm] || 0) + 1;

    if (info?.userId) {
      if (this.recentDisconnects.size > 500) {
        this.recentDisconnects.delete(this.recentDisconnects.keys().next().value);
      }
      this.recentDisconnects.set(info.userId, Date.now());
    }
  }

  recordRejected() {
    if (config.isEnabled()) this.rejectedAttempts++;
  }

  recordSnapshot({ reused = false, invalidated = false, emitted = false } = {}) {
    if (!config.isEnabled()) return;
    if (invalidated) this.invalidations++;
    if (reused) this.snapshotsReused++;
    else this.snapshotsGenerated++;
    if (emitted) this.emissionsCount++;
  }

  snapshot() {
    if (!config.isEnabled()) return { enabled: false, available: false };
    const perUser = new Map();
    const sellers = new Set();
    for (const info of this.activeSockets.values()) {
      if (info.userId) {
        perUser.set(info.userId, (perUser.get(info.userId) || 0) + 1);
        if (info.role === 'vendedor') sellers.add(info.userId);
      }
    }
    const activeConnections = this.activeSockets.size;
    const uniqueUsers = perUser.size;
    const multiConnectionUsers = [...perUser.values()].filter((c) => c > 1).length;
    const extraTabs = Math.max(0, activeConnections - uniqueUsers);

    return {
      enabled: true,
      available: true,
      namespaceMounted: this.namespaceMounted,
      namespace: '/cabina-socket',
      configuredLimit: this.configuredLimit,
      activeConnections,
      peakConnections: this.peakConnections,
      uniqueUsers,
      uniqueSellers: sellers.size,
      multiConnectionUsers,
      extraTabs,
      buyersConnectedToSocket: 0,
      buyersNote: 'Los compradores no se conectan a Socket.IO en la arquitectura actual (/cabina-socket exclusivo para vendedores).',
      disconnects: this.disconnects,
      reconnects: this.reconnects,
      rejectedAttempts: this.rejectedAttempts,
      disconnectReasons: { ...this.disconnectReasons },
      eventsIn: this.eventsIn,
      eventsOut: this.eventsOut,
      bytesIn: this.bytesIn,
      bytesOut: this.bytesOut,
      snapshotsGenerated: this.snapshotsGenerated,
      snapshotsReused: this.snapshotsReused,
      cacheHitRatePercent: (this.snapshotsGenerated + this.snapshotsReused) > 0
        ? Math.round((this.snapshotsReused / (this.snapshotsGenerated + this.snapshotsReused)) * 10000) / 100
        : null,
      invalidations: this.invalidations,
      emissionsCount: this.emissionsCount,
      updateIntervalMs: this.updateIntervalMs,
    };
  }

  reset() {
    this.activeSockets.clear();
    this.peakConnections = 0;
    this.disconnects = 0;
    this.reconnects = 0;
    this.rejectedAttempts = 0;
    this.eventsIn = 0;
    this.eventsOut = 0;
    this.bytesIn = 0;
    this.bytesOut = 0;
    this.snapshotsGenerated = 0;
    this.snapshotsReused = 0;
    this.invalidations = 0;
    this.emissionsCount = 0;
    this.recentDisconnects.clear();
    for (const k of Object.keys(this.disconnectReasons)) this.disconnectReasons[k] = 0;
  }
}

const singleton = new SocketCollector();
module.exports = { SocketCollector, socketCollector: singleton, normalizeReason };
