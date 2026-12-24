const mongoose = require('mongoose');
const User = require('../models/users');
const PerfilVendedor = require('../models/perfilVendedor');
const Producto = require('../models/productos');
const Live = require('../models/lives');
const SolicitudApartado = require('../models/solicitudApartado');
const Pedido = require('../models/pedidos');
const IdentidadExterna = require('../models/identidadExterna');
const costService = require('./costService');
const providerInventory = require('./providerInventoryService');
const {
  PRE_BETA_BLOCKERS,
  INFRA10_ALERT_CONTRACTS,
  buildGrowthStages,
  planFounderSlots,
  buildSaturationProjection,
  buildRecommendationsAndUpgrades,
} = require('./growthEngine');

const CACHE_TTL_MS = 60000;
let realGrowthCache = { fetchedAt: 0, data: null };

function realMetric(value, unit, source, description, opts = {}) {
  const available = typeof value === 'number' && Number.isFinite(value);
  return {
    value: available ? value : null,
    unit,
    sourceType: available ? (opts.sourceType || 'REAL') : 'NO_DISPONIBLE',
    source,
    updatedAt: new Date().toISOString(),
    description,
  };
}

async function collectRealGrowthAndFunnel() {
  if (mongoose.connection.readyState !== 1) {
    return {
      dbConnected: false,
      activeSellerDefinition:
        'Vendedor con actividad comercial observable (producto creado, LIVE iniciado o reserva/pedido atendido); distinto de inicio de sesión.',
      metrics: {
        registeredSellers: realMetric(null, 'vendedores', 'mongodb:users', 'Vendedores registrados.'),
        dauSellers: realMetric(null, 'vendedores', 'mongodb:lives+productos', 'Vendedores activos diarios (comercial).'),
        wauSellers: realMetric(null, 'vendedores', 'mongodb:lives+productos', 'Vendedores activos semanales (comercial).'),
        mauSellers: realMetric(null, 'vendedores', 'mongodb:lives+productos', 'Vendedores activos mensuales (comercial).'),
        newSellers30d: realMetric(null, 'vendedores', 'mongodb:users', 'Nuevos vendedores últimos 30 días.'),
        inactiveSellers30d: realMetric(null, 'vendedores', 'mongodb:users', 'Vendedores sin actividad comercial 30d.'),
        registeredBuyers: realMetric(null, 'compradores', 'mongodb:users', 'Compradores registrados.'),
        activeBuyers30d: realMetric(null, 'compradores', 'mongodb:solicitudes+pedidos', 'Compradores con reserva o pedido 30d.'),
        activeStores: realMetric(null, 'negocios', 'mongodb:perfil_vendedor', 'Negocios configurados.'),
        registeredProducts: realMetric(null, 'productos', 'mongodb:productos', 'Productos registrados.'),
        livesStarted: realMetric(null, 'LIVE', 'mongodb:lives', 'Transmisiones LIVE iniciadas.'),
        accumulatedLiveHours: realMetric(null, 'horas', 'mongodb:lives', 'Horas acumuladas de LIVE.'),
        reservationsGenerated: realMetric(null, 'reservas', 'mongodb:solicitudes_apartado', 'Reservas generadas (distinto de ventas).'),
        completedSales: realMetric(null, 'pedidos', 'mongodb:pedidos', 'Ventas/pedidos completados no cancelados.'),
        cohortRetentionPercent: realMetric(null, '%', 'mongodb:cohortes', 'Retención por cohortes (requiere >=2 meses de historial).'),
        reactivatedSellers: realMetric(null, 'vendedores', 'mongodb:lives', 'Vendedores reactivados tras >30d inactivos.'),
      },
      funnel: [],
    };
  }

  const now = Date.now();
  if (realGrowthCache.data && now - realGrowthCache.fetchedAt < CACHE_TTL_MS) {
    return realGrowthCache.data;
  }

  const d1 = new Date(now - 86400000);
  const d7 = new Date(now - 7 * 86400000);
  const d30 = new Date(now - 30 * 86400000);

  const [
    regSellers,
    verifiedSellers,
    newSellers30d,
    regBuyers,
    activeStores,
    regProducts,
    livesCount,
    reservationsCount,
    completedOrdersCount,
    sellersWithProducts,
    sellersWithTiktok,
    sellersWithLives,
    sellersWithRes,
    sellersWithOrders,
    activeBuyersRes,
    activeSellers1d,
    activeSellers7d,
    activeSellers30d,
    liveHoursAgg,
    simulatedLivesCount,
  ] = await Promise.all([
    User.countDocuments({ rol: 'vendedor', deletedAt: null }),
    User.countDocuments({ rol: 'vendedor', deletedAt: null, $or: [{ emailVerifiedAt: { $ne: null } }, { authenticationMode: 'external' }] }),
    User.countDocuments({ rol: 'vendedor', deletedAt: null, createdAt: { $gte: d30 } }),
    User.countDocuments({ rol: 'cliente', deletedAt: null }),
    PerfilVendedor.countDocuments({}),
    Producto.countDocuments({}),
    Live.countDocuments({}),
    SolicitudApartado.countDocuments({}),
    Pedido.countDocuments({ canceladoEn: null, estadoPago: 'pagado', estadoEntrega: 'entregado' }),
    Producto.distinct('vendedorId'),
    IdentidadExterna.distinct('usuarioId'),
    Live.distinct('vendedorId'),
    SolicitudApartado.distinct('vendedorId'),
    Pedido.distinct('vendedorId', { canceladoEn: null, estadoPago: 'pagado', estadoEntrega: 'entregado' }),
    SolicitudApartado.distinct('compradorId', { createdAt: { $gte: d30 }, compradorId: { $ne: null } }),
    Live.distinct('vendedorId', { createdAt: { $gte: d1 } }),
    Live.distinct('vendedorId', { createdAt: { $gte: d7 } }),
    Live.distinct('vendedorId', { createdAt: { $gte: d30 } }),
    Live.aggregate([
      { $match: { iniciadaEn: { $ne: null }, finalizadaEn: { $ne: null } } },
      { $project: { ms: { $subtract: ['$finalizadaEn', '$iniciadaEn'] } } },
      { $group: { _id: null, totalMs: { $sum: '$ms' } } },
    ]).catch(() => []),
    Live.countDocuments({ 'cabina.providerMode': 'simulated' }),
  ]);

  const totalLiveHours = liveHoursAgg?.[0]?.totalMs > 0 ? Math.round((liveHoursAgg[0].totalMs / 3600000) * 100) / 100 : 0;
  const inactive30d = Math.max(0, regSellers - activeSellers30d.length);

  const stageCounts = [
    { step: 1, label: 'Registro de vendedor', count: regSellers },
    { step: 2, label: 'Verificación de cuenta', count: verifiedSellers },
    { step: 3, label: 'Creación de negocio', count: activeStores },
    { step: 4, label: 'Registro de productos', count: sellersWithProducts.length },
    { step: 5, label: 'Vinculación con TikTok', count: sellersWithTiktok.length },
    { step: 6, label: 'Primera transmisión LIVE', count: sellersWithLives.length },
    { step: 7, label: 'Primera reserva generada', count: sellersWithRes.length },
    { step: 8, label: 'Primera venta completada', count: sellersWithOrders.length },
  ];

  const funnel = stageCounts.map((st, idx) => {
    const prev = idx === 0 ? st.count : stageCounts[idx - 1].count;
    const conv = prev > 0 ? Math.round((st.count / prev) * 1000) / 10 : null;
    const dropPct = conv !== null ? Math.round((100 - conv) * 10) / 10 : null;
    return {
      ...st,
      conversionFromPrevPercent: conv,
      dropOffPercent: dropPct,
      sourceType: 'REAL',
    };
  });

  const result = {
    dbConnected: true,
    activeSellerDefinition:
      'Vendedor con actividad comercial observable (producto creado, LIVE iniciado o reserva/pedido atendido); distinto de inicio de sesión.',
    metrics: {
      registeredSellers: realMetric(regSellers, 'vendedores', 'mongodb:users', 'Vendedores registrados (no eliminados).'),
      dauSellers: realMetric(activeSellers1d.length, 'vendedores', 'mongodb:lives', 'Vendedores con actividad LIVE en 24h.'),
      wauSellers: realMetric(activeSellers7d.length, 'vendedores', 'mongodb:lives', 'Vendedores con actividad LIVE en 7 días.'),
      mauSellers: realMetric(activeSellers30d.length, 'vendedores', 'mongodb:lives', 'Vendedores con actividad LIVE en 30 días.'),
      newSellers30d: realMetric(newSellers30d, 'vendedores', 'mongodb:users', 'Nuevos vendedores registrados últimos 30 días.'),
      inactiveSellers30d: realMetric(inactive30d, 'vendedores', 'mongodb:users-lives', 'Vendedores registrados sin LIVE en últimos 30 días.', { sourceType: 'CALCULADO' }),
      registeredBuyers: realMetric(regBuyers, 'compradores', 'mongodb:users', 'Compradores registrados.'),
      activeBuyers30d: realMetric(activeBuyersRes.length, 'compradores', 'mongodb:solicitudes_apartado', 'Compradores con reserva en 30d.'),
      activeStores: realMetric(activeStores, 'negocios', 'mongodb:perfil_vendedor', 'Negocios configurados.'),
      registeredProducts: realMetric(regProducts, 'productos', 'mongodb:productos', 'Productos en catálogo.'),
      livesStarted: realMetric(livesCount, 'LIVE', 'mongodb:lives', 'Transmisiones LIVE registradas.'),
      accumulatedLiveHours: realMetric(totalLiveHours, 'horas', 'mongodb:lives', 'Horas acumuladas en LIVEs finalizados.', { sourceType: 'CALCULADO' }),
      reservationsGenerated: realMetric(reservationsCount, 'reservas', 'mongodb:solicitudes_apartado', 'Reservas generadas (no equivale a venta).'),
      completedSales: realMetric(completedOrdersCount, 'pedidos', 'mongodb:pedidos', 'Pedidos pagados y entregados (excluye cancelados o pendientes).'),
      cohortRetentionPercent: realMetric(null, '%', 'mongodb:cohortes', 'Requiere >= 2 meses completos de historial comercial.'),
      reactivatedSellers: realMetric(null, 'vendedores', 'mongodb:cohortes', 'Requiere serie histórica multi-mes.'),
    },
    funnel,
    liveOriginNote:
      simulatedLivesCount > 0 && sellersWithTiktok.length === 0
        ? `Las ${livesCount} transmisiones registradas corresponden a modo simulado DEV (${simulatedLivesCount}); no requieren vinculación previa con TikTok OAuth.`
        : null,
  };

  realGrowthCache = { fetchedAt: now, data: result };
  return result;
}

async function getGrowthDashboard(options = {}) {
  const scenarioType = ['conservative', 'base', 'optimistic'].includes(options.scenario) ? options.scenario : 'base';
  const horizonMonths = [3, 6, 12, 24].includes(Number(options.horizon)) ? Number(options.horizon) : 12;

  const { getCapacity } = require('./infraService');
  const [realData, economicConfig, capacityData, providersData] = await Promise.all([
    collectRealGrowthAndFunnel(),
    costService.getEconomicConfig(),
    getCapacity(),
    providerInventory.listProviders(),
  ]);

  const stages = buildGrowthStages(economicConfig, {}, scenarioType);
  const foundersPlan = planFounderSlots(options.founders || {}, economicConfig);
  const saturation = buildSaturationProjection(realData.metrics, providersData, horizonMonths);
  const { recommendations, upgradeEvaluations } = buildRecommendationsAndUpgrades({
    realMetrics: realData.metrics,
    stages,
    economicConfig,
  });

  return {
    updatedAt: new Date().toISOString(),
    scenarioType,
    horizonMonths,
    exchangeRateHnl: economicConfig.exchangeRateHnl || 27,
    activeSellerDefinition: realData.activeSellerDefinition,
    realMetrics: realData.metrics,
    funnel: realData.funnel,
    liveOriginNote: realData.liveOriginNote || null,
    incorporationCapacity: {
      configuredLimits: capacityData.configuredLimits,
      sustainedLocalSimSellers: capacityData.sustainedProven.concurrentSimulatedSellers,
      burstLocalSimSellers: capacityData.locallyProven.maxConcurrentSimulatedSellers,
      productionCapacityStatus: 'NO_DISPONIBLE',
      productionCapacityNote: capacityData.productionCapacity.note,
      firstLimitingResource: 'Render Free (512 MB / CPU compartida / 5 GB egress) y observationOnly (1 captura/proceso)',
    },
    stages,
    foundersPlan,
    saturation,
    recommendations,
    upgradeEvaluations,
    preBetaBlockers: PRE_BETA_BLOCKERS,
    infra10AlertContracts: INFRA10_ALERT_CONTRACTS,
  };
}

async function planFounders(payload = {}) {
  const economicConfig = await costService.getEconomicConfig();
  return planFounderSlots(payload, economicConfig);
}

module.exports = {
  collectRealGrowthAndFunnel,
  getGrowthDashboard,
  planFounders,
};
