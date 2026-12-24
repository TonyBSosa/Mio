const { round2, convertUsdToHnl, simulateEconomicActivity } = require('./costEngine');
const { simulateProfitability } = require('./profitabilityEngine');

const GROWTH_STAGES = [5, 15, 25, 50, 100, 250, 500, 1000];

const PRE_BETA_BLOCKERS = [
  'Pruebas sostenidas de 60 minutos con 5 vendedores reales en reloj.',
  'Pruebas sostenidas de 30 minutos con 25 vendedores.',
  'Renovación automática de sesión validada en navegador real (>30 min).',
  'Validación en entorno Linux acotado a 512 MB RAM efectivos.',
  'Validación frente a MongoDB Atlas remoto.',
  'Navegación comercial exitosa de compradores sobre tiendas públicas sintéticas.',
  'Recuperación de capturas LIVE tras reinicio inesperado del backend.',
  'Tratamiento comercial de comentarios rechazados durante ráfagas (>20/s).',
  'Restricción de 1 captura por proceso en modo observationOnly.',
  'Validación visual autenticada del Centro de Control.',
  'Bloqueos comerciales pendientes del módulo 11.',
];

const INFRA10_ALERT_CONTRACTS = [
  { alertType: 'unexpected_growth', label: 'Crecimiento inesperado de registros/LIVE', sourceModule: 'INFRA-09', thresholdHint: '> +50% semanal sobre línea base' },
  { alertType: 'quota_near_exhaustion', label: 'Cuotas de proveedores próximas a agotarse', sourceModule: 'INFRA-05/09', thresholdHint: '>= 80% de cuota diaria/mensual' },
  { alertType: 'resource_saturation', label: 'Saturación de RAM/CPU/Event Loop', sourceModule: 'INFRA-03/09', thresholdHint: 'RSS >= 80% de 512 MB o ELU >= 85%' },
  { alertType: 'cost_spike', label: 'Aumento imprevisto de costos mensuales', sourceModule: 'INFRA-07/09', thresholdHint: '>= 80% del presupuesto autorizado' },
  { alertType: 'profitability_drop', label: 'Reducción de margen operativo', sourceModule: 'INFRA-08/09', thresholdHint: 'Resultado operativo < 0 con >= 10 vend. pago' },
  { alertType: 'activity_drop', label: 'Caída de actividad comercial semanal', sourceModule: 'INFRA-09', thresholdHint: '< -30% en LIVEs o reservas semanales' },
  { alertType: 'seller_churn', label: 'Abandono elevado de vendedores', sourceModule: 'INFRA-09', thresholdHint: 'Churn mensual > 10%' },
  { alertType: 'insufficient_capacity', label: 'Capacidad validada insuficiente para cupos', sourceModule: 'INFRA-06/09', thresholdHint: 'Simultáneos proyectados > 5 sostenidos / 25 lab' },
];

function buildGrowthStages(economicConfig = {}, profitabilityParams = {}, scenarioType = 'base') {
  const rate = economicConfig.exchangeRateHnl || 27;
  const mult = scenarioType === 'conservative' ? { active: 0.55, sim: 0.15 } : scenarioType === 'optimistic' ? { active: 0.85, sim: 0.35 } : { active: 0.7, sim: 0.25 };

  return GROWTH_STAGES.map((sellers) => {
    const activeExpected = Math.max(1, Math.round(sellers * mult.active));
    const simultaneousExpected = Math.max(1, Math.round(activeExpected * mult.sim));
    const infra = simulateEconomicActivity(
      {
        registeredSellers: sellers,
        activeSellersMonthly: activeExpected,
        simultaneousSellers: simultaneousExpected,
        streamsPerSellerMonth: 8,
        hoursPerStream: 2,
      },
      economicConfig,
    );
    const payingEst = Math.round(activeExpected * 0.4);
    const prof = simulateProfitability(
      {
        ...profitabilityParams,
        registeredSellers: sellers,
        freeSellers: activeExpected - payingEst,
        payingSellers: payingEst,
        founderSellers: 0,
      },
      economicConfig,
    );

    let stageStatus = 'estimated';
    if (sellers <= 5 && simultaneousExpected <= 5) stageStatus = 'validated_local_sim';
    else if (simultaneousExpected > 25) stageStatus = 'blocked_unvalidated';

    const pendingTech = [];
    if (simultaneousExpected > 5) pendingTech.push('Validar corrida sostenida >30m con esta simultaneidad');
    if (simultaneousExpected > 1) pendingTech.push('Confirmar salida de modo observationOnly (límite 1 captura)');
    if (infra.firstBottleneckProvider && !infra.firstBottleneckProvider.startsWith('Ninguno')) {
      pendingTech.push(`Resolver límite de ${infra.firstBottleneckProvider}`);
    }

    return {
      registeredSellers: sellers,
      activeExpected,
      simultaneousExpected,
      stageStatus,
      monthlyTransferGb: round2(infra.consumption.estimatedSocketTransferGbMonth + infra.consumption.estimatedHttpTransferGbMonth),
      monthlyMongoMb: infra.consumption.estimatedMongoStorageMb,
      estimatedPeakRamMb: infra.consumption.estimatedPeakRamWithUncertaintyMb,
      requiredInfrastructure: infra.firstBottleneckProvider.startsWith('Ninguno')
        ? 'Capas gratuitas de referencia'
        : `Escalón requerido en ${infra.firstBottleneckProvider}`,
      additionalMonthlyCostUsd: infra.costs.netTechMonthlyUsd,
      additionalMonthlyCostHnl: convertUsdToHnl(infra.costs.netTechMonthlyUsd, rate),
      projectedMrrUsd: prof.saasMetrics.mrrUsd,
      projectedMrrHnl: prof.saasMetrics.mrrHnl,
      supportHoursMonth: round2(activeExpected * 0.5),
      risks: simultaneousExpected > 25 ? 'Supera el máximo probado en laboratorio local (25 simultáneos).' : 'Requiere validar en contenedor 512 MB y Atlas remoto.',
      pendingTechnicalRequirements: pendingTech,
    };
  });
}

function planFounderSlots(raw = {}, economicConfig = {}) {
  const n = (v, fb, min = 0, max = 100000) => (Number.isFinite(Number(v)) ? Math.min(max, Math.max(min, Number(v))) : fb);
  const totalPlannedSlots = n(raw.totalPlannedSlots, 100, 1, 10000);
  const stageEnabledSlots = Math.min(totalPlannedSlots, n(raw.stageEnabledSlots, 25, 0, 10000));
  const onboardedFounders = Math.min(totalPlannedSlots, n(raw.onboardedFounders, 0, 0, 10000));
  const remainingSlots = Math.max(0, totalPlannedSlots - onboardedFounders);
  const minMonthlyActivity = n(raw.minMonthlyActivity, 4, 0, 100);
  const graceDays = n(raw.graceDays, 15, 0, 90);
  const maxProgramBudgetUsd = n(raw.maxProgramBudgetUsd, 100, 0, 100000);
  const benefitMonths = n(raw.benefitMonths, 6, 1, 36);
  const monthlyOnboardingRate = n(raw.monthlyOnboardingRate, 15, 1, 1000);

  const estSupportPerFounderUsd = 0.5;
  const estMonthlyCostUsd = round2(stageEnabledSlots * estSupportPerFounderUsd + (stageEnabledSlots > 25 ? 7 : 0));
  const cumulativeCostUsd = round2(estMonthlyCostUsd * benefitMonths);
  const rate = economicConfig.exchangeRateHnl || 27;
  const sustainableWithinBudget = estMonthlyCostUsd <= maxProgramBudgetUsd;
  const payingSellersToOffset = Math.ceil(estMonthlyCostUsd / 7.37);

  return {
    totalPlannedSlots,
    stageEnabledSlots,
    onboardedFounders,
    remainingSlots,
    minMonthlyActivity,
    graceDays,
    maxProgramBudgetUsd,
    benefitMonths,
    monthlyOnboardingRate,
    estimatedMonthlyCostUsd: estMonthlyCostUsd,
    estimatedMonthlyCostHnl: convertUsdToHnl(estMonthlyCostUsd, rate),
    cumulativeCostUsd,
    cumulativeCostHnl: convertUsdToHnl(cumulativeCostUsd, rate),
    sustainableWithinBudget,
    payingSellersToOffset,
    recommendationNote: sustainableWithinBudget
      ? `Habilitar lote de ${stageEnabledSlots} fundadores es sostenible dentro del presupuesto ($${maxProgramBudgetUsd}/mes), sujeto a pruebas pre-beta.`
      : `El lote de ${stageEnabledSlots} fundadores excede el presupuesto ($${maxProgramBudgetUsd}/mes); reducir cupos por etapa o asegurar ${payingSellersToOffset} vendedores de pago.`,
  };
}

function buildSaturationProjection(realMetrics, providersData, horizonMonths = 12) {
  const hasHistory = (realMetrics?.registeredSellers?.value ?? 0) > 0 && (realMetrics?.livesStarted?.value ?? 0) > 0;
  const items = [
    { resource: 'Almacenamiento MongoDB Atlas (M0 512 MB)', unit: 'MB', limit: 512 },
    { resource: 'Transferencia mensual Render Hobby (5 GB)', unit: 'GB', limit: 5 },
    { resource: 'Correos diarios Brevo Free (300/día)', unit: 'correos/día', limit: 300 },
    { resource: 'Solicitudes diarias Euler Community (1,500/día)', unit: 'req/día', limit: 1500 },
    { resource: 'WebSockets Euler simultáneos (25)', unit: 'WS', limit: 25 },
  ];

  return items.map((it) => ({
    ...it,
    observedTrendAvailable: hasHistory,
    estimatedExhaustionDate: hasHistory ? `Proyección estimada > ${horizonMonths} meses (margen ±25%)` : 'NO_DISPONIBLE (muestra histórica insuficiente)',
    confidence: hasHistory ? 'baja' : 'sin_evidencia',
  }));
}

function buildRecommendationsAndUpgrades({ realMetrics, stages, economicConfig, contributionPerPayingUsd = 6.75 }) {
  const safeContribution = Math.max(0.5, Number(contributionPerPayingUsd) || 6.75);
  const sellers = realMetrics?.registeredSellers?.value ?? 0;
  const recommendations = [
    {
      id: 'rec-lab-validation',
      action: 'Validar capacidad mediante laboratorio',
      reason: 'Persisten bloqueos pre-beta (60m 5 vendedores, 512 MB Linux y Atlas remoto).',
      triggerMetric: 'productionCapacity = NO_DISPONIBLE',
      evidence: 'INFRA-06D validado parcialmente; sin corrida Linux 512 MB.',
      estimatedCostUsd: 0,
      riskIfNoAction: 'Posible caída OOM o throttling en Render Free/Atlas M0 al abrir beta.',
      alternatives: ['Ejecutar pruebas en Docker/WSL2 512 MB antes de habilitar registros públicos'],
      confidence: 'alta',
    },
    {
      id: 'rec-optimize-before-pay',
      action: 'Optimizar consumo antes de ampliar infraestructura',
      reason: 'El payload Socket.IO completo (~20 KB) consume ~23.4 MB/h/vendedor.',
      triggerMetric: 'socketTransferMbPerHour = 23.4 MB/h',
      evidence: 'Medición de payloads en INFRA-06D.',
      estimatedCostUsd: 0,
      riskIfNoAction: 'Agotar 5 GB de egress de Render Hobby prematuramente.',
      alternatives: ['Implementar deltas incrementales Socket.IO', 'Mantener caché transport.js'],
      confidence: 'alta',
    },
  ];

  if (sellers === 0) {
    recommendations.push({
      id: 'rec-keep-free',
      action: 'Mantener infraestructura actual',
      reason: 'Sin carga comercial real activa en este entorno.',
      triggerMetric: 'registeredSellers = 0',
      evidence: 'Conteo real en MongoDB local/entorno.',
      estimatedCostUsd: 0,
      riskIfNoAction: 'Gasto innecesario contratando planes pagos anticipadamente.',
      alternatives: ['Permanecer en capas gratuitas durante desarrollo y pruebas'],
      confidence: 'alta',
    });
  }

  const upgradeEvaluations = [
    {
      upgradeName: 'Render Starter ($7/mes)',
      additionalMonthlyUsd: 7,
      requiredAdditionalRevenueUsd: round2(7 / 0.92),
      contributionMarginPerSellerUsd: round2(safeContribution),
      payingSellersNeeded: Math.ceil(7 / safeContribution),
      estimatedAdditionalCapacity: 'Elimina suspensión por inactividad; 512 MB RAM y 0.5 vCPU',
      costPerSellerUsd: 0.28,
      marginImpactPercent: -3.5,
      estimatedPaybackMonths: 1,
      comparison: {
        optimizeFirst: 'Mantener Render Free en dev; pasar a Starter solo al iniciar beta continua.',
        upgradeCurrent: '$7/mes en Render Starter (sin migración).',
        partialMigrate: 'No justificada por $7/mes.',
        changeProvider: 'Railway/Fly (~$5/mes) implica reconfigurar despliegue.',
      },
    },
    {
      upgradeName: 'Euler Business 10K ($50/mes)',
      additionalMonthlyUsd: 50,
      requiredAdditionalRevenueUsd: round2(50 / 0.92),
      contributionMarginPerSellerUsd: round2(safeContribution),
      payingSellersNeeded: Math.ceil(50 / safeContribution),
      estimatedAdditionalCapacity: 'De 25 a 100 WebSockets simultáneos y 10,000 req/día',
      costPerSellerUsd: 0.5,
      marginImpactPercent: -12,
      estimatedPaybackMonths: 2,
      comparison: {
        optimizeFirst: 'Desactivar experimento identidad 11.3 y evitar reconexiones en bucle.',
        upgradeCurrent: '$50/mes en Euler Business al acercarse a 20+ LIVE simultáneos.',
        partialMigrate: 'Usar modo simulado en pruebas y vitrina manual como respaldo.',
        changeProvider: 'No existe reemplazo inmediato sin reescribir conector Webcast.',
      },
    },
    {
      upgradeName: 'MongoDB Atlas Flex (~$8–$30/mes)',
      additionalMonthlyUsd: 8,
      requiredAdditionalRevenueUsd: round2(8 / 0.92),
      contributionMarginPerSellerUsd: round2(safeContribution),
      payingSellersNeeded: Math.ceil(8 / safeContribution),
      estimatedAdditionalCapacity: 'De 512 MB a 5 GB y hasta 500 ops/s',
      costPerSellerUsd: 0.16,
      marginImpactPercent: -4,
      estimatedPaybackMonths: 1,
      comparison: {
        optimizeFirst: 'Mantener presupuesto TTL <= 35 MB para telemetría INFRA.',
        upgradeCurrent: 'Subir a Atlas Flex (~$8/mes) al superar 400 MB o 80 ops/s sostenidas.',
        partialMigrate: 'Archivar comprobantes/auditorías antiguas fuera de M0.',
        changeProvider: 'No recomendada migración de motor (reglas transaccionales MongoDB).',
      },
    },
  ];

  return { recommendations, upgradeEvaluations, stagesSummaryCount: stages.length };
}

module.exports = {
  GROWTH_STAGES,
  PRE_BETA_BLOCKERS,
  INFRA10_ALERT_CONTRACTS,
  buildGrowthStages,
  planFounderSlots,
  buildSaturationProjection,
  buildRecommendationsAndUpgrades,
};
