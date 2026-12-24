const { performance } = require('node:perf_hooks');
const config = require('./config');
const { LatencyHistogram } = require('./histogram');
const { RingBuffer } = require('./ringBuffer');

const MAX_ROUTES = 100;
const MINUTE_BUCKETS = 60;

function normalizeRoute(req) {
  if (req.route?.path) {
    const base = req.baseUrl || '';
    const p = typeof req.route.path === 'string' ? req.route.path : '/pattern';
    return `${base}${p === '/' && base ? '' : p}` || '/';
  }
  const rawPath = (req.originalUrl || req.url || '/').split('?')[0];
  const segments = rawPath
    .split('/')
    .filter(Boolean)
    .slice(0, 6)
    .map((seg) => {
      if (/^[a-f0-9]{24}$/i.test(seg)) return ':id';
      if (/^[0-9]+$/.test(seg)) return ':num';
      if (/^[0-9a-f-]{36}$/i.test(seg)) return ':uuid';
      return seg.length > 40 ? ':param' : seg;
    });
  return '/' + segments.join('/');
}

function emptyScope() {
  return {
    total: 0,
    status2xx: 0,
    status3xx: 0,
    status4xx: 0,
    status5xx: 0,
    aborted: 0,
    timeouts: 0,
    bytesIn: 0,
    bytesOut: 0,
    histogram: new LatencyHistogram(512),
    routes: new Map(),
    minuteBuckets: new RingBuffer(MINUTE_BUCKETS),
    currentMinute: null,
  };
}

class HttpCollector {
  constructor() {
    this.concurrent = 0;
    this.commercial = emptyScope();
    this.infraMonitoring = emptyScope();
  }

  middleware() {
    return (req, res, next) => {
      if (!config.isEnabled()) return next();
      const started = performance.now();
      this.concurrent++;

      let bytesOut = 0;
      const origWrite = res.write;
      const origEnd = res.end;
      res.write = function (chunk, ...args) {
        if (chunk) bytesOut += Buffer.isBuffer(chunk) ? chunk.length : Buffer.byteLength(String(chunk));
        return origWrite.apply(this, [chunk, ...args]);
      };
      res.end = function (chunk, ...args) {
        if (chunk) bytesOut += Buffer.isBuffer(chunk) ? chunk.length : Buffer.byteLength(String(chunk));
        return origEnd.apply(this, [chunk, ...args]);
      };

      let finished = false;
      const onFinish = (aborted) => {
        if (finished) return;
        finished = true;
        this.concurrent = Math.max(0, this.concurrent - 1);
        try {
          const durationMs = performance.now() - started;
          const path = normalizeRoute(req);
          const isInfra = path.startsWith('/api/admin/infra');
          const scope = isInfra ? this.infraMonitoring : this.commercial;
          const status = aborted ? 499 : res.statusCode || 200;
          const bytesIn = Number(req.headers['content-length'] || 0) || 0;
          const finalOut = Number(res.getHeader('content-length') || 0) || bytesOut;

          this.recordScope(scope, {
            method: req.method || 'GET',
            route: path,
            status,
            durationMs,
            aborted,
            bytesIn,
            bytesOut: finalOut,
          });
        } catch {
          // La instrumentación nunca puede afectar la respuesta comercial.
        }
      };

      res.once('finish', () => onFinish(false));
      res.once('close', () => onFinish(!res.writableFinished));
      next();
    };
  }

  recordScope(scope, entry) {
    scope.total++;
    scope.bytesIn += entry.bytesIn;
    scope.bytesOut += entry.bytesOut;
    scope.histogram.record(entry.durationMs);

    if (entry.aborted) scope.aborted++;
    else if (entry.status === 408 || entry.status === 504) scope.timeouts++;

    if (entry.status >= 200 && entry.status < 300) scope.status2xx++;
    else if (entry.status >= 300 && entry.status < 400) scope.status3xx++;
    else if (entry.status >= 400 && entry.status < 500) scope.status4xx++;
    else if (entry.status >= 500) scope.status5xx++;

    const minuteKey = new Date().toISOString().slice(0, 16);
    if (!scope.currentMinute || scope.currentMinute.minute !== minuteKey) {
      scope.currentMinute = { minute: minuteKey, count: 0, errors5xx: 0, latencySum: 0 };
      scope.minuteBuckets.push(scope.currentMinute);
    }
    scope.currentMinute.count++;
    scope.currentMinute.latencySum += entry.durationMs;
    if (entry.status >= 500) scope.currentMinute.errors5xx++;

    const routeKey = `${entry.method} ${entry.route}`;
    let routeStat = scope.routes.get(routeKey);
    if (!routeStat) {
      if (scope.routes.size >= MAX_ROUTES) {
        routeStat = scope.routes.get('OTHER') || { route: 'OTHER', count: 0, errors: 0, maxMs: 0, sumMs: 0 };
        scope.routes.set('OTHER', routeStat);
      } else {
        routeStat = { route: routeKey, count: 0, errors: 0, maxMs: 0, sumMs: 0 };
        scope.routes.set(routeKey, routeStat);
      }
    }
    routeStat.count++;
    routeStat.sumMs += entry.durationMs;
    if (entry.durationMs > routeStat.maxMs) routeStat.maxMs = Math.round(entry.durationMs * 100) / 100;
    if (entry.status >= 500) routeStat.errors++;
  }

  summarizeScope(scope) {
    const hist = scope.histogram.summary();
    const buckets = scope.minuteBuckets.toArray().map((b) => ({
      label: b.minute.slice(11, 16),
      count: b.count,
      avgMs: b.count ? Math.round((b.latencySum / b.count) * 100) / 100 : 0,
      errors5xx: b.errors5xx,
    }));
    const lastMinute = buckets[buckets.length - 1]?.count || 0;
    const reqPerSec = Math.round((lastMinute / 60) * 100) / 100;
    const allRoutes = [...scope.routes.values()].map((r) => ({
      route: r.route,
      count: r.count,
      avgMs: r.count ? Math.round((r.sumMs / r.count) * 100) / 100 : 0,
      maxMs: r.maxMs,
      errors: r.errors,
    }));

    return {
      total: scope.total,
      reqPerSec,
      reqPerMin: lastMinute,
      status: {
        s2xx: scope.status2xx,
        s3xx: scope.status3xx,
        s4xx: scope.status4xx,
        s5xx: scope.status5xx,
        aborted: scope.aborted,
        timeouts: scope.timeouts,
      },
      errorRatePercent: scope.total ? Math.round((scope.status5xx / scope.total) * 10000) / 100 : 0,
      bytesIn: scope.bytesIn,
      bytesOut: scope.bytesOut,
      latency: hist,
      topEndpoints: [...allRoutes].sort((a, b) => b.count - a.count).slice(0, 10),
      slowestEndpoints: [...allRoutes].sort((a, b) => b.avgMs - a.avgMs).slice(0, 10),
      errorEndpoints: [...allRoutes].filter((r) => r.errors > 0).sort((a, b) => b.errors - a.errors).slice(0, 10),
      series: buckets,
    };
  }

  snapshot() {
    if (!config.isEnabled()) return { enabled: false, available: false };
    return {
      enabled: true,
      available: true,
      instanceId: config.INSTANCE_ID,
      concurrent: this.concurrent,
      commercial: this.summarizeScope(this.commercial),
      infraMonitoring: this.summarizeScope(this.infraMonitoring),
    };
  }

  reset() {
    this.concurrent = 0;
    this.commercial = emptyScope();
    this.infraMonitoring = emptyScope();
  }
}

const singleton = new HttpCollector();
module.exports = { HttpCollector, httpCollector: singleton, normalizeRoute };
