const fs = require('node:fs');
const { randomUUID } = require('node:crypto');

const INSTANCE_ID = randomUUID();
const STARTED_AT = new Date().toISOString();

function isEnabled(env = process.env) {
  const fallback = env.NODE_ENV === 'production' ? 'false' : 'true';
  return (env.INFRA_ENABLED ?? fallback) === 'true' && (env.INFRA_METRICS_ENABLED ?? 'true') === 'true';
}

function persistenceEnabled(env = process.env) {
  const fallback = env.NODE_ENV === 'production' ? 'false' : 'true';
  return isEnabled(env) && (env.INFRA_PERSISTENCE_ENABLED ?? fallback) === 'true';
}

function environmentName(env = process.env) {
  if (env.NODE_ENV === 'test' || env.MIO_TEST_MODE === 'true') return 'test';
  if (env.NODE_ENV === 'production') return 'production';
  return 'development';
}

function readCgroupLimitBytes() {
  // Nunca usar os.totalmem() como memoria contratada de Render.
  const candidates = [
    '/sys/fs/cgroup/memory.max',
    '/sys/fs/cgroup/memory/memory.limit_in_bytes',
  ];
  for (const file of candidates) {
    try {
      const raw = fs.readFileSync(file, 'utf8').trim();
      if (!raw || raw === 'max') continue;
      const val = Number(raw);
      // Valores cercanos a 2^63 indican sin límite en cgroup v1.
      if (Number.isFinite(val) && val > 0 && val < 1e14) {
        return val;
      }
    } catch {
      // No disponible en este SO o contenedor.
    }
  }
  return null;
}

function readCgroupCpuCores() {
  try {
    const raw = fs.readFileSync('/sys/fs/cgroup/cpu.max', 'utf8').trim();
    const [quotaStr, periodStr] = raw.split(/\s+/);
    if (quotaStr && quotaStr !== 'max' && periodStr) {
      const quota = Number(quotaStr);
      const period = Number(periodStr);
      if (Number.isFinite(quota) && Number.isFinite(period) && period > 0) {
        return Math.round((quota / period) * 100) / 100;
      }
    }
  } catch {
    // No disponible en este SO o contenedor.
  }
  return null;
}

function sampleIntervalMs(env = process.env) {
  const n = Number(env.INFRA_SAMPLE_INTERVAL_MS);
  return Number.isFinite(n) && n >= 1000 && n <= 300000 ? n : 15000;
}

module.exports = {
  INSTANCE_ID,
  STARTED_AT,
  isEnabled,
  persistenceEnabled,
  environmentName,
  readCgroupLimitBytes,
  readCgroupCpuCores,
  sampleIntervalMs,
};
