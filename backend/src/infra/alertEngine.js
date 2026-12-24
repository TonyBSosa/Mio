const { getGuide } = require('./responseGuides');

const MAX_INCIDENTS = 200;

// Umbrales iniciales estrictamente orientativos (no límites universalmente seguros).
const DEFAULT_RULES = [
  {
    ruleId: 'infra-ram-rss',
    category: 'infrastructure',
    title: 'Memoria RSS del proceso elevada',
    metricKey: 'proc.rssMb',
    operator: 'gte',
    threshold: 410,
    hysteresisRatio: 0.85,
    minDurationSamples: 2,
    severity: 'high',
    unit: 'MB',
    guideKey: 'high_memory',
    recommendation: 'Revisar buffers/cachés y validar en contenedor 512 MB antes de ampliar plan.',
    enabled: true,
    orientativeNote: 'Umbral orientativo frente a referencia 512 MB; no representa % del host si el denominador es desconocido.',
  },
  {
    ruleId: 'infra-event-loop-delay',
    category: 'infrastructure',
    title: 'Retraso elevado del Event Loop',
    metricKey: 'proc.eventLoopDelayP95Ms',
    operator: 'gte',
    threshold: 100,
    hysteresisRatio: 0.8,
    minDurationSamples: 2,
    severity: 'warning',
    unit: 'ms',
    guideKey: 'generic',
    recommendation: 'Inspeccionar operaciones síncronas o ráfagas de serialización.',
    enabled: true,
    orientativeNote: 'Valor orientativo inicial.',
  },
  {
    ruleId: 'infra-http-p95',
    category: 'infrastructure',
    title: 'Latencia HTTP p95 comercial elevada',
    metricKey: 'http.p95Ms',
    operator: 'gte',
    threshold: 600,
    hysteresisRatio: 0.8,
    minDurationSamples: 2,
    severity: 'warning',
    unit: 'ms',
    guideKey: 'generic',
    recommendation: 'Revisar consultas MongoDB y tiempos de transacción.',
    enabled: true,
    orientativeNote: 'Valor orientativo inicial.',
  },
  {
    ruleId: 'infra-http-5xx',
    category: 'infrastructure',
    title: 'Tasa de errores HTTP 5xx elevada',
    metricKey: 'http.error5xxRate',
    operator: 'gte',
    threshold: 5,
    hysteresisRatio: 0.6,
    minDurationSamples: 2,
    severity: 'critical',
    unit: '%',
    guideKey: 'generic',
    recommendation: 'Revisar logs de errores 5xx recientes en endpoints comerciales.',
    enabled: true,
    orientativeNote: 'Valor orientativo inicial.',
  },
  {
    ruleId: 'infra-mongo-down',
    category: 'infrastructure',
    title: 'MongoDB desconectado',
    metricKey: 'mongo.disconnected',
    operator: 'gte',
    threshold: 1,
    hysteresisRatio: 0.5,
    minDurationSamples: 1,
    severity: 'critical',
    unit: 'estado',
    guideKey: 'mongo_storage',
    recommendation: 'Verificar conectividad y estado del clúster MongoDB.',
    enabled: true,
    orientativeNote: 'Detección inmediata de pérdida de conexión.',
  },
  {
    ruleId: 'infra-socket-saturation',
    category: 'infrastructure',
    title: 'Saturación de sockets en /cabina-socket',
    metricKey: 'socket.activeConnections',
    operator: 'gte',
    threshold: 80,
    hysteresisRatio: 0.85,
    minDurationSamples: 2,
    severity: 'high',
    unit: 'sockets',
    guideKey: 'generic',
    recommendation: 'Cerca del límite configurado de 100 sockets en /cabina-socket.',
    enabled: true,
    orientativeNote: '80% del tope configurado (100).',
  },
  {
    ruleId: 'live-interrupted',
    category: 'live',
    title: 'Capturas LIVE interrumpidas',
    metricKey: 'live.interruptedCount',
    operator: 'gte',
    threshold: 1,
    hysteresisRatio: 0.5,
    minDurationSamples: 1,
    severity: 'high',
    unit: 'capturas',
    guideKey: 'live_interrupted',
    recommendation: 'Inspeccionar motivo de cierre y estado del proveedor en /transmisiones.',
    enabled: true,
    orientativeNote: 'Umbral orientativo.',
  },
  {
    ruleId: 'live-discarded-comments',
    category: 'live',
    title: 'Comentarios LIVE descartados o cola saturada',
    metricKey: 'live.discardedTotal',
    operator: 'gte',
    threshold: 10,
    hysteresisRatio: 0.7,
    minDurationSamples: 1,
    severity: 'warning',
    unit: 'eventos',
    guideKey: 'live_discarded_comments',
    recommendation: 'Revisar ráfagas >20/s y profundidad de cola en /transmisiones.',
    enabled: true,
    orientativeNote: 'Umbral orientativo.',
  },
  {
    ruleId: 'provider-quota-warning',
    category: 'providers',
    title: 'Cuota de proveedor próxima a agotarse (>=80%)',
    metricKey: 'providers.maxUsedPercent',
    operator: 'gte',
    threshold: 80,
    hysteresisRatio: 0.9,
    minDurationSamples: 1,
    severity: 'warning',
    unit: '%',
    guideKey: 'euler_quota',
    recommendation: 'Aplicar optimizaciones antes de contratar escalón pago.',
    enabled: true,
    orientativeNote: 'Basado en cuotas de referencia INFRA-05.',
  },
  {
    ruleId: 'provider-quota-exhausted',
    category: 'providers',
    title: 'Cuota de proveedor agotada (>=100%)',
    metricKey: 'providers.maxUsedPercent',
    operator: 'gte',
    threshold: 100,
    hysteresisRatio: 0.9,
    minDurationSamples: 1,
    severity: 'critical',
    unit: '%',
    guideKey: 'euler_quota',
    recommendation: 'Revisar proveedor afectado y activar contingencia o escalón.',
    enabled: true,
    orientativeNote: 'Basado en cuotas de referencia INFRA-05.',
  },
  {
    ruleId: 'provider-unreachable',
    category: 'providers',
    title: 'Proveedores sin telemetría confirmada',
    metricKey: 'providers.unavailableCount',
    operator: 'gte',
    threshold: 1,
    hysteresisRatio: 0.5,
    minDurationSamples: 2,
    severity: 'info',
    unit: 'proveedores',
    guideKey: 'generic',
    recommendation: 'Indica métricas pendientes de API externa o configuración manual; no implica caída del proveedor.',
    enabled: true,
    orientativeNote: 'Informativa: distingue falta de medición de caída real del proveedor.',
  },
  {
    ruleId: 'econ-budget-exceeded',
    category: 'economics',
    title: 'Presupuesto mensual superado',
    metricKey: 'economics.budgetUsagePercent',
    operator: 'gte',
    threshold: 100,
    hysteresisRatio: 0.9,
    minDurationSamples: 1,
    severity: 'high',
    unit: '%',
    guideKey: 'budget_exceeded',
    recommendation: 'Revisar costos confirmados/estimados y ajustar presupuesto o consumo.',
    enabled: true,
    orientativeNote: 'Solo se evalúa cuando monthlyBudgetUsd > 0.',
  },
  {
    ruleId: 'telemetry-budget-warning',
    category: 'infrastructure',
    title: 'Presupuesto de almacenamiento de telemetría >=80%',
    metricKey: 'telemetry.budgetUsedPercent',
    operator: 'gte',
    threshold: 80,
    hysteresisRatio: 0.9,
    minDurationSamples: 1,
    severity: 'warning',
    unit: '%',
    guideKey: 'mongo_storage',
    recommendation: 'Ejecutar poda de buckets de minuto o reducir retención de detalle.',
    enabled: true,
    orientativeNote: 'Umbral sobre presupuesto interno de 35 MB (INFRA-11).',
  },
];

function createAlertEngine(initialRules = DEFAULT_RULES) {
  const rules = new Map(initialRules.map((r) => [r.ruleId, { ...r, silenceUntil: null }]));
  const consecutiveBreaches = new Map();
  const incidents = [];
  const { randomBytes } = require('node:crypto');

  function findOpenIncident(ruleId, contextKey) {
    return incidents.find((i) => i.ruleId === ruleId && i.affectedContext === contextKey && i.state !== 'resolved');
  }

  function evaluateSample(metrics = {}, contextKey = 'global', now = new Date()) {
    const nowMs = now.getTime();
    const nowIso = now.toISOString();
    const newIncidents = [];
    const autoRecovered = [];

    for (const rule of rules.values()) {
      if (!rule.enabled) continue;
      if (rule.silenceUntil && new Date(rule.silenceUntil).getTime() > nowMs) continue;

      const observed = metrics[rule.metricKey];
      // Nunca generar alertas de anomalías cuando la métrica es desconocida (null/undefined/NaN)
      if (observed === null || observed === undefined || !Number.isFinite(Number(observed))) {
        consecutiveBreaches.set(`${rule.ruleId}:${contextKey}`, 0);
        continue;
      }

      const val = Number(observed);
      const breached = rule.operator === 'gte' ? val >= rule.threshold : val <= rule.threshold;
      const recoveryLimit = rule.threshold * (rule.hysteresisRatio ?? 0.85);
      const recovered = rule.operator === 'gte' ? val < recoveryLimit : val > recoveryLimit;
      const key = `${rule.ruleId}:${contextKey}`;
      const existing = findOpenIncident(rule.ruleId, contextKey);

      if (breached) {
        const streak = (consecutiveBreaches.get(key) || 0) + 1;
        consecutiveBreaches.set(key, streak);
        if (streak >= (rule.minDurationSamples || 1)) {
          if (existing) {
            existing.lastDetectedAt = nowIso;
            existing.observedValue = val;
            existing.repeatCount += 1;
          } else {
            const inc = {
              id: `INC-${randomBytes(12).toString('hex')}`,
              ruleId: rule.ruleId,
              category: rule.category,
              severity: rule.severity,
              title: rule.title,
              startedAt: nowIso,
              lastDetectedAt: nowIso,
              triggerMetric: rule.metricKey,
              observedValue: val,
              threshold: rule.threshold,
              unit: rule.unit,
              affectedContext: contextKey,
              state: 'open',
              repeatCount: 1,
              recommendation: rule.recommendation,
              guide: getGuide(rule.guideKey),
              resolvedAt: null,
              resolutionType: null,
            };
            incidents.unshift(inc);
            if (incidents.length > MAX_INCIDENTS) incidents.length = MAX_INCIDENTS;
            newIncidents.push(inc);
          }
        }
      } else {
        consecutiveBreaches.set(key, 0);
        if (existing && recovered) {
          existing.state = 'resolved';
          existing.resolvedAt = nowIso;
          existing.resolutionType = 'auto_recovered';
          autoRecovered.push(existing);
        }
      }
    }

    return { newIncidents, autoRecovered };
  }

  function updateRule(ruleId, patch = {}) {
    const rule = rules.get(ruleId);
    if (!rule) {
      throw Object.assign(new Error('Regla no encontrada'), { status: 404, mensaje: 'Regla de alerta no encontrada' });
    }
    if (typeof patch.enabled === 'boolean') rule.enabled = patch.enabled;
    if (patch.threshold !== undefined && Number.isFinite(Number(patch.threshold)) && Number(patch.threshold) >= 0) {
      rule.threshold = Number(patch.threshold);
    }
    if (patch.minDurationSamples !== undefined && Number.isFinite(Number(patch.minDurationSamples))) {
      rule.minDurationSamples = Math.min(20, Math.max(1, Math.round(Number(patch.minDurationSamples))));
    }
    if (['info', 'warning', 'high', 'critical'].includes(patch.severity)) {
      rule.severity = patch.severity;
    }
    if (patch.silenceMinutes !== undefined) {
      const mins = Number(patch.silenceMinutes);
      rule.silenceUntil = mins > 0 ? new Date(Date.now() + mins * 60000).toISOString() : null;
    }
    return { ...rule };
  }

  function updateIncidentState(incidentId, nextState) {
    const validStates = new Set(['open', 'acknowledged', 'investigating', 'resolved']);
    if (!validStates.has(nextState)) {
      throw Object.assign(new Error('Estado inválido'), { status: 400, mensaje: 'Estado de incidente inválido' });
    }
    const inc = incidents.find((i) => i.id === incidentId);
    if (!inc) {
      throw Object.assign(new Error('Incidente no encontrado'), { status: 404, mensaje: 'Incidente no encontrado' });
    }
    inc.state = nextState;
    if (nextState === 'resolved') {
      inc.resolvedAt = new Date().toISOString();
      inc.resolutionType = 'manual';
    } else {
      inc.resolvedAt = null;
      inc.resolutionType = null;
    }
    return { ...inc };
  }

  function listRules() {
    return Array.from(rules.values()).map((r) => ({ ...r }));
  }

  function listIncidents({ category = '', severity = '', state = '' } = {}) {
    return incidents.filter((i) => {
      if (category && i.category !== category) return false;
      if (severity && i.severity !== severity) return false;
      if (state && i.state !== state) return false;
      return true;
    });
  }

  function getSummary() {
    const active = incidents.filter((i) => i.state !== 'resolved');
    return {
      activeCount: active.length,
      criticalCount: active.filter((i) => i.severity === 'critical').length,
      highCount: active.filter((i) => i.severity === 'high').length,
      warningCount: active.filter((i) => i.severity === 'warning').length,
      infoCount: active.filter((i) => i.severity === 'info').length,
      totalStored: incidents.length,
    };
  }

  return {
    evaluateSample,
    updateRule,
    updateIncidentState,
    listRules,
    listIncidents,
    getSummary,
  };
}

module.exports = {
  DEFAULT_RULES,
  createAlertEngine,
};
