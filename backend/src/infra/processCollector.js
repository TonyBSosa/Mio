const { monitorEventLoopDelay, performance } = require('node:perf_hooks');
const os = require('node:os');
const config = require('./config');
const { RingBuffer } = require('./ringBuffer');

const MB = 1024 * 1024;
const round2 = (n) => Math.round(n * 100) / 100;
const CPU_CORES = Math.max(1, os.cpus().length);

class ProcessCollector {
  constructor({ maxSamples = 240 } = {}) {
    this.samples = new RingBuffer(maxSamples);
    this.timer = null;
    this.loopMonitor = null;
    this.prevCpu = null;
    this.prevHr = null;
    this.prevElu = null;
    this.initialRssMb = null;
    this.maxRssMb = 0;
    this.maxCpuPercent = 0;
    this.containerMemLimitBytes = config.readCgroupLimitBytes();
    this.containerCpuCores = config.readCgroupCpuCores();
  }

  start(intervalMs = config.sampleIntervalMs()) {
    if (!config.isEnabled() || this.timer) return;
    try {
      this.loopMonitor = monitorEventLoopDelay({ resolution: 20 });
      this.loopMonitor.enable();
    } catch {
      this.loopMonitor = null;
    }
    this.prevCpu = process.cpuUsage();
    this.prevHr = performance.now();
    try {
      this.prevElu = performance.eventLoopUtilization();
    } catch {
      this.prevElu = null;
    }
    this.sample();
    this.timer = setInterval(() => this.sample(), intervalMs);
    this.timer.unref();
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    try {
      this.loopMonitor?.disable();
    } catch {
      // Ignorar al detener.
    }
    this.loopMonitor = null;
  }

  sample() {
    if (!config.isEnabled()) return null;
    try {
      const mem = process.memoryUsage();
      const rssMb = round2(mem.rss / MB);
      const heapUsedMb = round2(mem.heapUsed / MB);
      const heapTotalMb = round2(mem.heapTotal / MB);
      const externalMb = round2((mem.external || 0) / MB);
      const arrayBuffersMb = round2((mem.arrayBuffers || 0) / MB);

      if (this.initialRssMb === null) this.initialRssMb = rssMb;
      if (rssMb > this.maxRssMb) this.maxRssMb = rssMb;

      const nowHr = performance.now();
      const elapsedMs = this.prevHr !== null ? Math.max(1, nowHr - this.prevHr) : 1;
      const cpuDelta = this.prevCpu ? process.cpuUsage(this.prevCpu) : { user: 0, system: 0 };
      this.prevCpu = process.cpuUsage();
      this.prevHr = nowHr;

      const userMs = round2(cpuDelta.user / 1000);
      const systemMs = round2(cpuDelta.system / 1000);
      const cpuPercent = this.samples.length === 0 && elapsedMs < 50
        ? 0
        : round2(((cpuDelta.user + cpuDelta.system) / 1000 / elapsedMs) * 100);
      const hostCpuPercent = round2(cpuPercent / CPU_CORES);
      if (cpuPercent > this.maxCpuPercent) this.maxCpuPercent = cpuPercent;

      let eluPercent = null;
      try {
        const currentElu = performance.eventLoopUtilization(this.prevElu || undefined);
        eluPercent = round2(currentElu.utilization * 100);
        this.prevElu = performance.eventLoopUtilization();
      } catch {
        eluPercent = null;
      }

      const loopP50Ms = this.loopMonitor ? round2(this.loopMonitor.percentile(50) / 1e6) : null;
      const loopP95Ms = this.loopMonitor ? round2(this.loopMonitor.percentile(95) / 1e6) : null;
      const loopP99Ms = this.loopMonitor ? round2(this.loopMonitor.percentile(99) / 1e6) : null;
      const loopMaxMs = this.loopMonitor ? round2(this.loopMonitor.max / 1e6) : null;
      this.loopMonitor?.reset();

      const entry = {
        timestamp: new Date().toISOString(),
        rssMb,
        heapUsedMb,
        heapTotalMb,
        externalMb,
        arrayBuffersMb,
        cpuPercent,
        hostCpuPercent,
        cpuUserMs: userMs,
        cpuSystemMs: systemMs,
        eluPercent,
        eventLoopDelayP50Ms: loopP50Ms,
        eventLoopDelayP95Ms: loopP95Ms,
        eventLoopDelayP99Ms: loopP99Ms,
        eventLoopDelayMaxMs: loopMaxMs,
      };
      this.samples.push(entry);
      return entry;
    } catch {
      return null;
    }
  }

  snapshot() {
    if (!config.isEnabled()) {
      return { enabled: false, available: false };
    }
    const list = this.samples.toArray();
    const latest = list[list.length - 1] || this.sample();
    const avgRssMb = list.length ? round2(list.reduce((a, b) => a + b.rssMb, 0) / list.length) : null;
    const avgCpuPercent = list.length ? round2(list.reduce((a, b) => a + b.cpuPercent, 0) / list.length) : null;
    const growthMb = latest && this.initialRssMb !== null ? round2(latest.rssMb - this.initialRssMb) : null;
    const containerLimitMb = this.containerMemLimitBytes ? round2(this.containerMemLimitBytes / MB) : null;
    const saturated = Boolean(
      (latest?.eventLoopDelayP95Ms !== null && latest.eventLoopDelayP95Ms > 100) ||
      (latest?.eluPercent !== null && latest.eluPercent > 85),
    );

    return {
      enabled: true,
      available: true,
      instanceId: config.INSTANCE_ID,
      startedAt: config.STARTED_AT,
      uptimeSeconds: Math.floor(process.uptime()),
      nodeProcess: {
        latest,
        avgRssMb,
        maxRssMb: this.maxRssMb,
        sessionMemoryGrowthMb: growthMb,
        avgCpuPercent,
        maxCpuPercent: this.maxCpuPercent,
        saturated,
      },
      containerLimits: {
        memoryLimitMb: containerLimitMb,
        cpuCoresLimit: this.containerCpuCores,
        note: containerLimitMb === null
          ? 'Límite de contenedor/Render no expuesto por cgroup en este entorno; no se asume os.totalmem().'
          : 'Límite detectado desde cgroup del contenedor.',
      },
      series: list,
    };
  }

  reset() {
    this.samples.clear();
    this.initialRssMb = null;
    this.maxRssMb = 0;
    this.maxCpuPercent = 0;
  }
}

const singleton = new ProcessCollector();
module.exports = { ProcessCollector, processCollector: singleton };
