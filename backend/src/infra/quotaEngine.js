const DEFAULT_THRESHOLDS = { attention: 60, warning: 80, critical: 90, exhausted: 100 };

function daysInMonth(date = new Date()) {
  const y = date.getUTCFullYear();
  const m = date.getUTCMonth();
  return new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
}

function getPeriodWindow(quotaType, periodStartDay = 1, now = new Date()) {
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  const d = now.getUTCDate();

  if (quotaType === 'daily') {
    const start = new Date(Date.UTC(y, m, d, 0, 0, 0));
    const end = new Date(Date.UTC(y, m, d + 1, 0, 0, 0));
    const elapsedDays = Math.max(0.04, (now - start) / 86400000);
    return { start, end, totalDays: 1, elapsedDays };
  }

  if (quotaType === 'monthly' || quotaType === 'shared_project') {
    const clampedDay = Math.min(periodStartDay, daysInMonth(now));
    let start = new Date(Date.UTC(y, m, clampedDay, 0, 0, 0));
    if (now < start) {
      const prevMonth = new Date(Date.UTC(y, m - 1, 1));
      start = new Date(Date.UTC(prevMonth.getUTCFullYear(), prevMonth.getUTCMonth(), Math.min(periodStartDay, daysInMonth(prevMonth)), 0, 0, 0));
    }
    const nextMonth = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
    const end = new Date(Date.UTC(nextMonth.getUTCFullYear(), nextMonth.getUTCMonth(), Math.min(periodStartDay, daysInMonth(nextMonth)), 0, 0, 0));
    const totalDays = Math.max(1, Math.round((end - start) / 86400000));
    const elapsedDays = Math.max(0.04, (now - start) / 86400000);
    return { start, end, totalDays, elapsedDays };
  }

  return null;
}

function classifyTrafficLight({
  consumed,
  limit,
  unlimited = false,
  providerAvailable = true,
  stale = false,
  thresholds = DEFAULT_THRESHOLDS,
  quotaType = 'monthly',
}) {
  if (!providerAvailable) return 'provider_unavailable';
  if (unlimited) return 'no_quota_applicable';
  if (limit === null || limit === undefined) return 'unconfigured';
  if (consumed === null || consumed === undefined || !Number.isFinite(consumed)) return 'unknown_consumption';
  if (stale) return 'stale_data';
  if (limit <= 0) return consumed > 0 ? 'exhausted' : 'unconfigured';

  const pct = (consumed / limit) * 100;
  const th = { ...DEFAULT_THRESHOLDS, ...thresholds };
  if (pct >= th.exhausted) return 'exhausted';
  if (pct >= th.critical) return 'critical';
  if (pct >= th.warning) return 'warning';
  if (pct >= th.attention) return 'attention';
  return 'normal';
}

function evaluateResourceQuota({
  consumed,
  limit,
  unlimited = false,
  quotaType = 'monthly',
  periodStartDay = 1,
  thresholds = DEFAULT_THRESHOLDS,
  providerAvailable = true,
  stale = false,
  daysObserved = null,
  now = new Date(),
}) {
  const trafficLight = classifyTrafficLight({
    consumed,
    limit,
    unlimited,
    providerAvailable,
    stale,
    thresholds,
    quotaType,
  });

  const hasConsumed = typeof consumed === 'number' && Number.isFinite(consumed) && consumed >= 0;
  const hasLimit = !unlimited && typeof limit === 'number' && Number.isFinite(limit) && limit > 0;

  const available = hasConsumed && hasLimit ? Math.max(0, Math.round((limit - consumed) * 100) / 100) : null;
  const usedPercent = hasConsumed && hasLimit ? Math.round((consumed / limit) * 10000) / 100 : null;
  const remainingPercent = usedPercent !== null ? Math.max(0, Math.round((100 - usedPercent) * 100) / 100) : null;
  const safetyMarginPercent = remainingPercent;

  // No proyectar almacenamiento acumulativo ni conexiones simultáneas como cuotas renovables mensuales.
  const canProjectRenewable = ['daily', 'monthly', 'shared_project'].includes(quotaType);
  const window = canProjectRenewable ? getPeriodWindow(quotaType, periodStartDay, now) : null;
  const effectiveDays = daysObserved !== null ? daysObserved : window?.elapsedDays ?? 0;

  let dailyAverage = null;
  let projectedEndOfPeriod = null;
  let estimatedExhaustionDate = null;
  let projectionStatus = 'not_applicable';

  if (!canProjectRenewable) {
    projectionStatus = quotaType === 'cumulative' ? 'cumulative_no_monthly_reset' : 'concurrency_peak_based';
  } else if (!hasConsumed || effectiveDays < 2) {
    projectionStatus = 'insufficient_history';
  } else if (window) {
    dailyAverage = Math.round((consumed / effectiveDays) * 100) / 100;
    projectedEndOfPeriod = Math.round(dailyAverage * window.totalDays * 100) / 100;
    projectionStatus = 'projected';
    if (hasLimit && dailyAverage > 0 && consumed < limit) {
      const daysLeft = (limit - consumed) / dailyAverage;
      const exh = new Date(now.getTime() + daysLeft * 86400000);
      estimatedExhaustionDate = exh.toISOString();
    }
  }

  return {
    consumed: hasConsumed ? consumed : null,
    limit: hasLimit ? limit : null,
    unlimited,
    available,
    usedPercent,
    remainingPercent,
    safetyMarginPercent,
    dailyAverage,
    projectedEndOfPeriod,
    estimatedExhaustionDate,
    projectionStatus,
    trafficLight,
    exceeded: hasConsumed && hasLimit ? consumed > limit : false,
  };
}

module.exports = {
  DEFAULT_THRESHOLDS,
  daysInMonth,
  getPeriodWindow,
  classifyTrafficLight,
  evaluateResourceQuota,
};
