const config = require('./config');
const { LatencyHistogram } = require('./histogram');

const READ_COMMANDS = new Set(['find', 'aggregate', 'count', 'countDocuments', 'distinct', 'ping', 'hello']);
const WRITE_COMMANDS = new Set(['insert', 'update', 'delete', 'findAndModify', 'bulkWrite']);
const STATE_LABELS = { 0: 'disconnected', 1: 'connected', 2: 'connecting', 3: 'disconnecting' };

class MongoCollector {
  constructor() {
    this.observedConnections = new WeakSet();
    this.observedClients = new WeakSet();
    this.connection = null;
    this.connectedAt = null;
    this.disconnects = 0;
    this.reconnects = 0;
    this.errors = 0;
    this.reads = 0;
    this.writes = 0;
    this.otherOps = 0;
    this.failedOps = 0;
    this.failedTransactions = 0;
    this.retries = 0;
    this.pendingOps = 0;
    this.pool = { total: null, checkedOut: 0, cleared: 0 };
    this.histogram = new LatencyHistogram(256);
    this.statsCache = { fetchedAt: 0, data: null };
  }

  observe(connection) {
    if (!connection || this.observedConnections.has(connection)) return;
    this.observedConnections.add(connection);
    this.connection = connection;

    if (connection.readyState === 1 && !this.connectedAt) {
      this.connectedAt = Date.now();
    }

    connection.on('connected', () => {
      if (!config.isEnabled()) return;
      if (this.disconnects > 0) this.reconnects++;
      this.connectedAt = Date.now();
      this.attachClient(connection);
    });
    connection.on('reconnected', () => {
      if (!config.isEnabled()) return;
      this.reconnects++;
      this.connectedAt = Date.now();
    });
    connection.on('disconnected', () => {
      if (!config.isEnabled()) return;
      this.disconnects++;
      this.connectedAt = null;
    });
    connection.on('error', () => {
      if (!config.isEnabled()) return;
      this.errors++;
    });

    this.attachClient(connection);
  }

  attachClient(connection) {
    try {
      const client = typeof connection.getClient === 'function' ? connection.getClient() : connection.client;
      if (!client || this.observedClients.has(client) || typeof client.on !== 'function') return;
      this.observedClients.add(client);

      client.on('commandStarted', (ev) => {
        if (!config.isEnabled()) return;
        this.pendingOps++;
        const cmd = ev?.commandName;
        if (READ_COMMANDS.has(cmd)) this.reads++;
        else if (WRITE_COMMANDS.has(cmd)) this.writes++;
        else this.otherOps++;
      });

      client.on('commandSucceeded', (ev) => {
        if (!config.isEnabled()) return;
        this.pendingOps = Math.max(0, this.pendingOps - 1);
        if (Number.isFinite(ev?.duration)) this.histogram.record(ev.duration);
      });

      client.on('commandFailed', (ev) => {
        if (!config.isEnabled()) return;
        this.pendingOps = Math.max(0, this.pendingOps - 1);
        this.failedOps++;
        if (Number.isFinite(ev?.duration)) this.histogram.record(ev.duration);
        if (['abortTransaction', 'commitTransaction'].includes(ev?.commandName)) {
          this.failedTransactions++;
        }
      });

      client.on('connectionPoolCreated', (ev) => {
        if (!config.isEnabled()) return;
        if (ev?.options?.maxPoolSize) this.pool.total = ev.options.maxPoolSize;
      });
      client.on('connectionPoolCleared', () => {
        if (!config.isEnabled()) return;
        this.pool.cleared++;
      });
      client.on('connectionCheckedOut', () => {
        if (!config.isEnabled()) return;
        this.pool.checkedOut++;
      });
      client.on('connectionCheckedIn', () => {
        if (!config.isEnabled()) return;
        this.pool.checkedOut = Math.max(0, this.pool.checkedOut - 1);
      });
    } catch {
      // El cliente Mongo puede no estar inicializado aún.
    }
  }

  async getDbStorageStats() {
    const conn = this.connection;
    if (!conn || conn.readyState !== 1 || !conn.db) return null;
    const now = Date.now();
    if (this.statsCache.data && now - this.statsCache.fetchedAt < 60000) {
      return this.statsCache.data;
    }
    try {
      const raw = await conn.db.stats({ scale: 1024 * 1024 });
      const data = {
        dataSizeMb: Math.round((raw.dataSize || 0) * 100) / 100,
        indexSizeMb: Math.round((raw.indexSize || 0) * 100) / 100,
        storageSizeMb: Math.round((raw.storageSize || 0) * 100) / 100,
        collections: raw.collections || 0,
      };
      this.statsCache = { fetchedAt: now, data };
      return data;
    } catch {
      return this.statsCache.data;
    }
  }

  async snapshot() {
    if (!config.isEnabled()) return { enabled: false, available: false };
    const readyState = this.connection ? this.connection.readyState : 0;
    const state = STATE_LABELS[readyState] || 'disconnected';
    const storage = readyState === 1 ? await this.getDbStorageStats() : null;

    return {
      enabled: true,
      available: true,
      state,
      readyState,
      connectedSeconds: this.connectedAt ? Math.floor((Date.now() - this.connectedAt) / 1000) : 0,
      disconnects: this.disconnects,
      reconnects: this.reconnects,
      errors: this.errors,
      observedByMio: {
        totalOps: this.reads + this.writes + this.otherOps,
        reads: this.reads,
        writes: this.writes,
        otherOps: this.otherOps,
        pendingOps: this.pendingOps,
        failedOps: this.failedOps,
        failedTransactions: this.failedTransactions,
        retries: this.retries,
        latency: this.histogram.summary(),
      },
      pool: { ...this.pool },
      storage,
      clusterScopeNote: 'Métricas observadas desde este proceso MIO; no representan operaciones totales del clúster ni cuota oficial de Atlas.',
    };
  }

  reset() {
    this.disconnects = 0;
    this.reconnects = 0;
    this.errors = 0;
    this.reads = 0;
    this.writes = 0;
    this.otherOps = 0;
    this.failedOps = 0;
    this.failedTransactions = 0;
    this.retries = 0;
    this.pendingOps = 0;
    this.pool = { total: null, checkedOut: 0, cleared: 0 };
    this.histogram.reset();
    this.statsCache = { fetchedAt: 0, data: null };
  }
}

const singleton = new MongoCollector();
module.exports = { MongoCollector, mongoCollector: singleton };
