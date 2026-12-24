class LatencyHistogram {
  constructor(maxSamples = 512) {
    this.maxSamples = Math.max(16, maxSamples);
    this.samples = [];
    this.count = 0;
    this.sum = 0;
    this.max = 0;
    this.min = Infinity;
  }

  record(ms) {
    if (!Number.isFinite(ms) || ms < 0) return;
    const val = Math.round(ms * 100) / 100;
    this.count++;
    this.sum += val;
    if (val > this.max) this.max = val;
    if (val < this.min) this.min = val;

    if (this.samples.length < this.maxSamples) {
      this.samples.push(val);
    } else {
      // Reemplazo determinístico circular para mantener acotada la memoria.
      this.samples[this.count % this.maxSamples] = val;
    }
  }

  percentile(p) {
    if (this.samples.length === 0) return null;
    const sorted = [...this.samples].sort((a, b) => a - b);
    const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
    return sorted[idx];
  }

  summary() {
    if (this.count === 0) {
      return { count: 0, avgMs: null, minMs: null, maxMs: null, p50Ms: null, p95Ms: null, p99Ms: null };
    }
    return {
      count: this.count,
      avgMs: Math.round((this.sum / this.count) * 100) / 100,
      minMs: this.min === Infinity ? null : this.min,
      maxMs: this.max,
      p50Ms: this.percentile(50),
      p95Ms: this.percentile(95),
      p99Ms: this.percentile(99),
    };
  }

  reset() {
    this.samples = [];
    this.count = 0;
    this.sum = 0;
    this.max = 0;
    this.min = Infinity;
  }
}

module.exports = { LatencyHistogram };
