const mongoose = require('mongoose');
const InfraEconomicConfig = require('../models/infraEconomicConfig');
const InfraEconomicScenario = require('../models/infraEconomicScenario');
const InfraEconomicLedger = require('../models/infraEconomicLedger');
const providerInventory = require('./providerInventoryService');
const { OFFICIAL_PROVIDER_CATALOG, PRICING_CONSULTED_AT } = require('./costCatalog');
const {
  INFRA06_CALIBRATION,
  convertUsdToHnl,
  fromCents,
  round2,
  toCents,
  simulateEconomicActivity,
  buildStandardScenarios,
} = require('./costEngine');

const MAX_SAVED_SCENARIOS = 50;
const VALID_PROFILES = new Set(['low', 'normal', 'high', 'custom']);
const VALID_CATEGORIES = new Set(['fixed_tech', 'variable_tech', 'extraordinary', 'non_tech_operating']);
const VALID_LEDGER_TYPES = new Set([
  'manual_invoice',
  'credit_grant',
  'extraordinary_expense',
  'price_snapshot',
  'budget_snapshot',
]);

function assertDbReady() {
  if (mongoose.connection.readyState !== 1) {
    throw Object.assign(new Error('Base de datos no disponible'), {
      status: 503,
      mensaje: 'Base de datos no disponible para guardar configuración económica',
    });
  }
}

function defaultEconomicConfig() {
  return {
    configKey: 'default',
    exchangeRateHnl: 27,
    exchangeRateSource: 'Configuración inicial administrativa (1 USD = 27 HNL)',
    exchangeRateUpdatedAt: new Date().toISOString(),
    monthlyBudgetUsd: 0,
    maxAuthorizedBudgetUsd: 50,
    contingencyReserveUsd: 0,
    applicableTaxesPercent: 0,
    paymentFeesPercent: 0,
    monthlyDiscountsUsd: 0,
    availableCreditsUsd: 0,
    creditsExpiresAt: null,
    billingPeriod: 'monthly',
    uncertaintyFactorPercent: 25,
    customCostItems: [],
  };
}

async function getEconomicConfig() {
  if (mongoose.connection.readyState !== 1) return defaultEconomicConfig();
  try {
    const doc = await InfraEconomicConfig.findOne({ configKey: 'default' }).lean();
    return doc ? { ...defaultEconomicConfig(), ...doc } : defaultEconomicConfig();
  } catch {
    return defaultEconomicConfig();
  }
}

function validateNumber(val, fieldName, min = 0, max = 10000000) {
  const n = Number(val);
  if (!Number.isFinite(n) || n < min || n > max) {
    throw Object.assign(new Error(`Campo inválido: ${fieldName}`), {
      status: 400,
      mensaje: `Valor inválido para ${fieldName} (rango ${min}–${max})`,
    });
  }
  return n;
}

async function updateEconomicConfig(payload = {}, actor = {}) {
  assertDbReady();
  const current = await getEconomicConfig();
  const patch = {};

  if (payload.exchangeRateHnl !== undefined) {
    patch.exchangeRateHnl = validateNumber(payload.exchangeRateHnl, 'exchangeRateHnl', 1, 500);
    patch.exchangeRateUpdatedAt = new Date();
    patch.exchangeRateSource =
      typeof payload.exchangeRateSource === 'string' && payload.exchangeRateSource.trim()
        ? payload.exchangeRateSource.trim().slice(0, 180)
        : 'Actualización manual administrativa';
  }
  if (payload.monthlyBudgetUsd !== undefined) {
    patch.monthlyBudgetUsd = round2(validateNumber(payload.monthlyBudgetUsd, 'monthlyBudgetUsd', 0, 1000000));
  }
  if (payload.maxAuthorizedBudgetUsd !== undefined) {
    patch.maxAuthorizedBudgetUsd = round2(validateNumber(payload.maxAuthorizedBudgetUsd, 'maxAuthorizedBudgetUsd', 0, 1000000));
  }
  if (payload.contingencyReserveUsd !== undefined) {
    patch.contingencyReserveUsd = round2(validateNumber(payload.contingencyReserveUsd, 'contingencyReserveUsd', 0, 1000000));
  }
  if (payload.applicableTaxesPercent !== undefined) {
    patch.applicableTaxesPercent = round2(validateNumber(payload.applicableTaxesPercent, 'applicableTaxesPercent', 0, 100));
  }
  if (payload.paymentFeesPercent !== undefined) {
    patch.paymentFeesPercent = round2(validateNumber(payload.paymentFeesPercent, 'paymentFeesPercent', 0, 100));
  }
  if (payload.monthlyDiscountsUsd !== undefined) {
    patch.monthlyDiscountsUsd = round2(validateNumber(payload.monthlyDiscountsUsd, 'monthlyDiscountsUsd', 0, 1000000));
  }
  if (payload.availableCreditsUsd !== undefined) {
    patch.availableCreditsUsd = round2(validateNumber(payload.availableCreditsUsd, 'availableCreditsUsd', 0, 1000000));
  }
  if (payload.uncertaintyFactorPercent !== undefined) {
    patch.uncertaintyFactorPercent = round2(validateNumber(payload.uncertaintyFactorPercent, 'uncertaintyFactorPercent', 0, 200));
  }
  if (payload.billingPeriod === 'monthly' || payload.billingPeriod === 'annual') {
    patch.billingPeriod = payload.billingPeriod;
  }
  if (Array.isArray(payload.customCostItems)) {
    if (payload.customCostItems.length > 50) {
      throw Object.assign(new Error('Demasiados rubros'), {
        status: 400,
        mensaje: 'Máximo 50 rubros personalizados permitidos',
      });
    }
    patch.customCostItems = payload.customCostItems.map((it, idx) => {
      const cat = VALID_CATEGORIES.has(it.category) ? it.category : 'fixed_tech';
      return {
        itemId: String(it.itemId || `item-${idx + 1}`).slice(0, 64),
        label: String(it.label || 'Rubro sin nombre').trim().slice(0, 120),
        category: cat,
        subCategory: String(it.subCategory || 'general').slice(0, 64),
        amountUsd: round2(validateNumber(it.amountUsd ?? 0, 'amountUsd', 0, 1000000)),
        billingPeriod: ['monthly', 'annual', 'one_time'].includes(it.billingPeriod) ? it.billingPeriod : 'monthly',
        sourceType: 'MANUAL',
        notes: String(it.notes || '').slice(0, 300),
      };
    });
  }

  patch.updatedBy = actor.id || null;

  const updated = await InfraEconomicConfig.findOneAndUpdate(
    { configKey: 'default' },
    { $set: { ...current, ...patch, configKey: 'default' } },
    { new: true, upsert: true, setDefaultsOnInsert: true },
  ).lean();

  return updated;
}

async function listSavedScenarios() {
  if (mongoose.connection.readyState !== 1) return [];
  try {
    return await InfraEconomicScenario.find({}).sort({ createdAt: -1 }).limit(MAX_SAVED_SCENARIOS).lean();
  } catch {
    return [];
  }
}

async function saveScenario(payload = {}, actor = {}) {
  assertDbReady();
  const count = await InfraEconomicScenario.countDocuments({});
  if (count >= MAX_SAVED_SCENARIOS) {
    throw Object.assign(new Error('Límite de escenarios'), {
      status: 400,
      mensaje: `Máximo ${MAX_SAVED_SCENARIOS} escenarios guardados para proteger el almacenamiento Atlas M0`,
    });
  }

  const name = typeof payload.name === 'string' ? payload.name.trim().slice(0, 120) : '';
  if (!name) {
    throw Object.assign(new Error('Nombre requerido'), {
      status: 400,
      mensaje: 'El escenario requiere un nombre descriptivo',
    });
  }
  const profile = VALID_PROFILES.has(payload.profile) ? payload.profile : 'custom';
  const cfg = await getEconomicConfig();
  const sim = simulateEconomicActivity(payload.params || {}, cfg);

  const created = await InfraEconomicScenario.create({
    name,
    profile,
    notes: typeof payload.notes === 'string' ? payload.notes.trim().slice(0, 400) : '',
    params: sim.params,
    resultSnapshot: {
      estimatedMonthlyTotalUsd: sim.costs.netTechMonthlyUsd,
      estimatedMonthlyTotalHnl: sim.costs.netTechMonthlyHnl,
      firstBottleneckProvider: sim.firstBottleneckProvider,
      exceedsProvenCapacity: sim.exceedsProvenCapacity,
      exchangeRateUsed: cfg.exchangeRateHnl,
    },
    createdBy: actor.id || null,
  });

  return created.toObject();
}

async function deleteScenario(id) {
  assertDbReady();
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw Object.assign(new Error('ID inválido'), { status: 400, mensaje: 'Identificador de escenario inválido' });
  }
  const deleted = await InfraEconomicScenario.findByIdAndDelete(id).lean();
  if (!deleted) {
    throw Object.assign(new Error('No encontrado'), { status: 404, mensaje: 'Escenario no encontrado' });
  }
  return { deletedId: id };
}

async function listLedgerEntries(limit = 50) {
  if (mongoose.connection.readyState !== 1) return [];
  try {
    return await InfraEconomicLedger.find({}).sort({ recordedAt: -1 }).limit(Math.min(100, limit)).lean();
  } catch {
    return [];
  }
}

async function addLedgerEntry(payload = {}, actor = {}) {
  assertDbReady();
  const entryType = VALID_LEDGER_TYPES.has(payload.entryType) ? payload.entryType : null;
  if (!entryType) {
    throw Object.assign(new Error('Tipo inválido'), { status: 400, mensaje: 'Tipo de registro económico inválido' });
  }
  const label = typeof payload.label === 'string' ? payload.label.trim().slice(0, 160) : '';
  if (!label) {
    throw Object.assign(new Error('Etiqueta requerida'), { status: 400, mensaje: 'La descripción del movimiento es obligatoria' });
  }
  const amountOriginal = round2(validateNumber(payload.amountOriginal, 'amountOriginal', 0, 10000000));
  const currencyOriginal = payload.currencyOriginal === 'HNL' ? 'HNL' : 'USD';
  const cfg = await getEconomicConfig();
  const rate = cfg.exchangeRateHnl || 27;

  const amountUsdLocked = currencyOriginal === 'USD' ? amountOriginal : round2(amountOriginal / rate);
  const amountHnlLocked = currencyOriginal === 'HNL' ? amountOriginal : convertUsdToHnl(amountOriginal, rate);
  const costClass =
    entryType === 'credit_grant'
      ? 'credit'
      : VALID_CATEGORIES.has(payload.costClass)
        ? payload.costClass
        : 'fixed_tech';

  const now = new Date();
  const periodKey =
    typeof payload.periodKey === 'string' && /^\d{4}-\d{2}$/.test(payload.periodKey)
      ? payload.periodKey
      : `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;

  const doc = await InfraEconomicLedger.create({
    entryType,
    periodKey,
    providerId: String(payload.providerId || 'general').slice(0, 64),
    label,
    costClass,
    amountOriginal,
    currencyOriginal,
    exchangeRateAtRecord: rate,
    amountUsdLocked,
    amountHnlLocked,
    sourceType: 'MANUAL',
    notes: typeof payload.notes === 'string' ? payload.notes.trim().slice(0, 300) : '',
    recordedAt: now,
    actorId: actor.id || null,
  });

  return doc.toObject();
}

function buildProvidersBreakdown(inventoryProviders = [], economicConfig = {}) {
  const rate = economicConfig.exchangeRateHnl || 27;
  const catalogMap = new Map(OFFICIAL_PROVIDER_CATALOG.map((c) => [c.providerId, c]));

  let confirmedMonthlyCents = 0;
  let referenceMonthlyCents = 0;
  let unknownCostCount = 0;
  let nearUpgradeCount = 0;

  const rows = inventoryProviders
    .filter((p) => p.isContractedActive)
    .map((p) => {
      const cat = catalogMap.get(p.providerId);
      const isConfirmed = p.planVerificationStatus === 'verified' && p.priceType === 'confirmed_contract';
      const hasPrice = typeof p.monthlyPrice === 'number' && Number.isFinite(p.monthlyPrice);
      const monthlyUsd = hasPrice ? (p.currency === 'HNL' ? round2(p.monthlyPrice / rate) : round2(p.monthlyPrice)) : null;

      if (isConfirmed && monthlyUsd !== null) {
        confirmedMonthlyCents += toCents(monthlyUsd);
      } else if (monthlyUsd !== null) {
        referenceMonthlyCents += toCents(monthlyUsd);
      } else {
        unknownCostCount += 1;
      }

      const maxPct = (p.resources || []).reduce((acc, r) => {
        const pct = r.evaluation?.usedPercent;
        return typeof pct === 'number' && pct > acc ? pct : acc;
      }, 0);
      if (maxPct >= 60) nearUpgradeCount += 1;

      return {
        providerId: p.providerId,
        name: p.name,
        category: p.category,
        costClass: cat?.costClass || 'fixed_tech',
        planName: p.planName,
        planVerificationStatus: p.planVerificationStatus,
        priceType: p.priceType,
        confirmedMonthlyUsd: isConfirmed ? monthlyUsd : null,
        referenceMonthlyUsd: !isConfirmed ? monthlyUsd : null,
        monthlyHnl: monthlyUsd !== null ? convertUsdToHnl(monthlyUsd, rate) : null,
        sourceType: isConfirmed ? 'MANUAL' : hasPrice ? 'PROVEEDOR' : 'NO_DISPONIBLE',
        consultedAt: cat?.consultedAt || PRICING_CONSULTED_AT,
        officialPricingUrl: p.officialPricingUrl || cat?.officialPricingUrl || '',
        maxQuotaUsedPercent: maxPct > 0 ? round2(maxPct) : null,
        statusLabel: isConfirmed ? 'Confirmado' : hasPrice ? 'Referencia pública' : 'Desconocido',
        tiers: cat?.tiers || [],
        optimizationsBeforeUpgrade: cat?.optimizationsBeforeUpgrade || [],
        alternatives: cat?.alternatives || [],
      };
    });

  return {
    rows,
    hasConfirmedContracts: confirmedMonthlyCents > 0 || inventoryProviders.some((p) => p.isContractedActive && p.planVerificationStatus === 'verified' && p.priceType === 'confirmed_contract'),
    confirmedMonthlyUsd: inventoryProviders.some((p) => p.isContractedActive && p.planVerificationStatus === 'verified' && p.priceType === 'confirmed_contract')
      ? fromCents(confirmedMonthlyCents)
      : null,
    referenceMonthlyUsd: fromCents(referenceMonthlyCents),
    unknownCostCount,
    nearUpgradeCount,
  };
}

async function getCostsDashboard(profile = 'normal') {
  const safeProfile = VALID_PROFILES.has(profile) && profile !== 'custom' ? profile : 'normal';
  const [economicConfig, inventory, savedScenarios, ledger] = await Promise.all([
    getEconomicConfig(),
    providerInventory.listProviders(),
    listSavedScenarios(),
    listLedgerEntries(30),
  ]);

  const breakdown = buildProvidersBreakdown(inventory.providers || [], economicConfig);
  const scenarios = buildStandardScenarios(economicConfig, safeProfile);
  const base5 = scenarios.find((s) => s.registeredSellers === 5) || scenarios[0];

  const rate = economicConfig.exchangeRateHnl || 27;
  const confirmedUsd = breakdown.confirmedMonthlyUsd;
  const estimatedTechUsd = round2(breakdown.referenceMonthlyUsd + (base5?.netTechMonthlyUsd || 0));
  const budgetUsd = economicConfig.monthlyBudgetUsd || 0;
  const baseForBudget = confirmedUsd ?? estimatedTechUsd;
  const availableBudgetUsd = budgetUsd > 0 ? round2(Math.max(0, budgetUsd - Math.max(baseForBudget, estimatedTechUsd))) : null;

  // Primer escalón futuro proyectado en la curva 5 -> 1000 (incluyendo restricción operativa previa de Render Free)
  const firstPaidScenario = scenarios.find((s) => s.netTechMonthlyUsd > 0) || null;
  const nextExpectedExpense = firstPaidScenario
    ? `Render Free requiere Starter ($7/mes) si se exige disponibilidad continua; por cuota, ${firstPaidScenario.firstBottleneckProvider} al alcanzar ~${firstPaidScenario.registeredSellers} vendedores (${firstPaidScenario.simultaneousSellers} simultáneos): $${firstPaidScenario.netTechMonthlyUsd}/mes`
    : 'Dentro de capas gratuitas hasta 1,000 vendedores según supuestos actuales';

  const profitabilityContract = {
    version: 'infra-08-contract-v1',
    exchangeRateHnl: rate,
    confirmedTechMonthlyUsd: confirmedUsd,
    estimatedBase5SellersUsd: base5?.netTechMonthlyUsd ?? 0,
    estimatedCostPerActiveSellerUsd: base5?.costPerActiveSellerUsd ?? null,
    estimatedMarginalSellerUsd: base5?.marginalCostNextSellerUsd ?? null,
    provenSustainedSellers: INFRA06_CALIBRATION.sustainedProvenSellers,
    provenShortBurstSellers: INFRA06_CALIBRATION.shortBurstProvenSellers,
    readyForRevenuePairing: true,
    missingForProfitability: [
      'Precios de suscripción/comisión MIO (INFRA-08)',
      'Planes contratados confirmados manualmente en proveedores',
      'Facturación real acumulada de Render, Atlas y Supabase',
    ],
  };

  return {
    updatedAt: new Date().toISOString(),
    pricingConsultedAt: PRICING_CONSULTED_AT,
    currencyDefault: 'USD',
    exchangeRateHnl: rate,
    header: {
      hasConfirmedContracts: breakdown.hasConfirmedContracts,
      confirmedMonthlyUsd: confirmedUsd,
      confirmedMonthlyHnl: convertUsdToHnl(confirmedUsd, rate),
      estimatedMonthlyUsd: estimatedTechUsd,
      estimatedMonthlyHnl: convertUsdToHnl(estimatedTechUsd, rate),
      monthlyBudgetUsd: budgetUsd,
      availableBudgetUsd,
      availableBudgetHnl: convertUsdToHnl(availableBudgetUsd, rate),
      nextExpectedExpense,
      providersWithUnknownCosts: breakdown.unknownCostCount,
      providersNearUpgrade: breakdown.nearUpgradeCount,
    },
    economicConfig,
    calibration: INFRA06_CALIBRATION,
    providersBreakdown: breakdown.rows,
    catalogAlternatives: OFFICIAL_PROVIDER_CATALOG.filter((c) => (c.alternatives || []).length > 0).map((c) => ({
      providerId: c.providerId,
      name: c.name,
      optimizationsBeforeUpgrade: c.optimizationsBeforeUpgrade,
      alternatives: c.alternatives,
    })),
    scenariosProfile: safeProfile,
    scenarios,
    savedScenarios,
    ledger,
    profitabilityContract,
  };
}

async function simulate(params = {}) {
  const cfg = await getEconomicConfig();
  return simulateEconomicActivity(params, cfg);
}

module.exports = {
  getEconomicConfig,
  updateEconomicConfig,
  listSavedScenarios,
  saveScenario,
  deleteScenario,
  listLedgerEntries,
  addLedgerEntry,
  getCostsDashboard,
  simulate,
};
