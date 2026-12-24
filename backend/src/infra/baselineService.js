const config = require('./config');
const { processCollector } = require('./processCollector');
const { httpCollector } = require('./httpCollector');
const { socketCollector } = require('./socketCollector');
const { mongoCollector } = require('./mongoCollector');

class BaselineService {
  constructor() {
    this.baselines = new Map();
  }

  async capture(label = 'idle') {
    const proc = processCollector.snapshot();
    const http = httpCollector.snapshot();
    const sock = socketCollector.snapshot();
    const db = await mongoCollector.snapshot();

    const snap = {
      label,
      capturedAt: new Date().toISOString(),
      instanceId: config.INSTANCE_ID,
      rssMb: proc.nodeProcess?.latest?.rssMb ?? null,
      heapUsedMb: proc.nodeProcess?.latest?.heapUsedMb ?? null,
      cpuPercent: proc.nodeProcess?.latest?.cpuPercent ?? null,
      eventLoopDelayP95Ms: proc.nodeProcess?.latest?.eventLoopDelayP95Ms ?? null,
      commercialRequestsTotal: http.commercial?.total ?? 0,
      infraRequestsTotal: http.infraMonitoring?.total ?? 0,
      commercialP95Ms: http.commercial?.latency?.p95Ms ?? null,
      socketConnections: sock.activeConnections ?? 0,
      mongoOpsTotal: db.observedByMio?.totalOps ?? 0,
    };
    this.baselines.set(label, snap);
    return snap;
  }

  list() {
    return [...this.baselines.values()];
  }
}

module.exports = { BaselineService, baselineService: new BaselineService() };
