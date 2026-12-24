const { OFFICIAL_PROVIDER_CATALOG } = require('./costCatalog');

// Referencias empíricas de INFRA-06 (manteniendo separación estricta entre medido, calculado y estimado).
const INFRA06_CALIBRATION = {
  baseRamMb: { value: 96, sourceType: 'REAL', note: 'RSS base observado en reposo local (INFRA-06C).' },
  incrementalRamPerSellerMb: {
    value: 4.9,
    sourceType: 'ESTIMADO',
    note: 'Aproximación incremental observada localmente; pendiente validar como modelo predictivo.',
  },
  socketTransferMbPerHourPerSeller: {
    value: 23.4,
    sourceType: 'CALCULADO',
    note: 'Payload JSON serializado bajo perfil de 25 vendedores en 3 min; no equivale a tráfico TCP facturado.',
  },
  avgPayloadBytes: 20059,
  maxPayloadBytes: 26176,
  snapshotMongoQueries: 2,
  sustainedProvenSellers: 5,
  sustainedProvenMinutes: 30,
  shortBurstProvenSellers: 25,
  shortBurstProvenMinutes: 3,
};

const SCENARIO_PRESETS = [5, 10, 25, 50, 100, 250, 500, 1000];

const PROFILE_DEFAULTS = {
  low: {
    activeRatio: 0.5,
    simultaneousRatio: 0.15,
    streamsPerSellerMonth: 4,
    hoursPerStream: 1.5,
    activeDaysPerMonth: 15,
    commentsPerMinute: 5,
    reservationsPerStream: 6,
    productsPerSeller: 30,
    imagesPerProduct: 1,
    avgImageSizeKb: 140,
    simultaneousTabsPerSeller: 1,
  },
  normal: {
    activeRatio: 0.7,
    simultaneousRatio: 0.25,
    streamsPerSellerMonth: 8,
    hoursPerStream: 2,
    activeDaysPerMonth: 20,
    commentsPerMinute: 20,
    reservationsPerStream: 15,
    productsPerSeller: 50,
    imagesPerProduct: 2,
    avgImageSizeKb: 180,
    simultaneousTabsPerSeller: 1,
  },
  high: {
    activeRatio: 0.9,
    simultaneousRatio: 0.4,
    streamsPerSellerMonth: 15,
    hoursPerStream: 3,
    activeDaysPerMonth: 25,
    commentsPerMinute: 60,
    reservationsPerStream: 30,
    productsPerSeller: 100,
    imagesPerProduct: 3,
    avgImageSizeKb: 220,
    simultaneousTabsPerSeller: 2,
  },
};

function toCents(val) {
  if (val === null || val === undefined || !Number.isFinite(Number(val))) return 0;
  return Math.round(Number(val) * 100);
}

function fromCents(cents) {
  return Math.round(cents) / 100;
}

function round2(val) {
  if (val === null || val === undefined || !Number.isFinite(Number(val))) return null;
  return Math.round(Number(val) * 100) / 100;
}

function convertUsdToHnl(usd, rate = 27) {
  if (usd === null || usd === undefined || !Number.isFinite(Number(usd))) return null;
  const centsUsd = toCents(usd);
  const rateScaled = Math.round(Number(rate) * 10000);
  return Math.round((centsUsd * rateScaled) / 10000) / 100;
}

function convertHnlToUsd(hnl, rate = 27) {
  if (hnl === null || hnl === undefined || !Number.isFinite(Number(hnl)) || rate <= 0) return null;
  return round2(Number(hnl) / Number(rate));
}

function normalizeSimParams(raw = {}) {
  const num = (v, fallback, min = 0, max = 10000000) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  };
  const regSellers = num(raw.registeredSellers, 5, 0, 100000);
  const activeSellers = Math.min(regSellers, num(raw.activeSellersMonthly, Math.min(regSellers, 5), 0, 100000));
  const simSellers = Math.min(activeSellers || regSellers, num(raw.simultaneousSellers, Math.min(activeSellers || regSellers, 5), 0, 10000));

  return {
    registeredSellers: regSellers,
    activeSellersMonthly: activeSellers,
    simultaneousSellers: simSellers,
    registeredBuyers: num(raw.registeredBuyers, regSellers * 25, 0, 1000000),
    activeBuyersMonthly: num(raw.activeBuyersMonthly, activeSellers * 15, 0, 1000000),
    simultaneousBuyers: num(raw.simultaneousBuyers, simSellers * 10, 0, 100000),
    streamsPerSellerMonth: num(raw.streamsPerSellerMonth, 8, 0, 1000),
    hoursPerStream: num(raw.hoursPerStream, 2, 0, 24),
    activeDaysPerMonth: num(raw.activeDaysPerMonth, 20, 1, 31),
    commentsPerMinute: num(raw.commentsPerMinute, 20, 0, 5000),
    reservationsPerStream: num(raw.reservationsPerStream, 15, 0, 10000),
    productsPerSeller: num(raw.productsPerSeller, 50, 0, 10000),
    imagesPerProduct: num(raw.imagesPerProduct, 2, 0, 20),
    avgImageSizeKb: num(raw.avgImageSizeKb, 180, 0, 10240),
    receiptsPerMonth: num(raw.receiptsPerMonth, activeSellers * 24, 0, 1000000),
    emailsPerMonth: num(raw.emailsPerMonth, activeSellers * 30, 0, 5000000),
    simultaneousTabsPerSeller: num(raw.simultaneousTabsPerSeller, 1, 1, 20),
    adminDashboardHoursMonth: num(raw.adminDashboardHoursMonth, 20, 0, 744),
  };
}

function evaluateTierSteps(consumption, catalog = OFFICIAL_PROVIDER_CATALOG) {
  const results = [];

  for (const prov of catalog) {
    const tiers = prov.tiers || [];
    if (!tiers.length) continue;

    let selectedTier = tiers[0];
    let nextTier = tiers[1] || null;
    let triggerReason = 'Dentro de cuota gratuita de referencia';
    let upgradeRequired = false;
    let optimizationFirst = false;

    if (prov.providerId === 'render') {
      const needRam = consumption.estimatedPeakRamWithUncertaintyMb;
      const needBwGb = consumption.estimatedSocketTransferGbMonth + consumption.estimatedHttpTransferGbMonth;
      const matched = tiers.find((t) => (t.ramMb || 0) >= needRam && (t.bandwidthGbMonth || 0) >= needBwGb) || tiers[tiers.length - 1];
      selectedTier = matched;
      const idx = tiers.indexOf(matched);
      nextTier = tiers[idx + 1] || null;
      if (idx > 0) {
        upgradeRequired = true;
        if (needRam <= 512 && needBwGb > 5) {
          optimizationFirst = true;
          triggerReason = `Transferencia estimada (${round2(needBwGb)} GB/mes) supera 5 GB de Hobby; optimizar payloads Socket.IO antes de subir plan.`;
        } else {
          triggerReason = `RAM pico estimada (${round2(needRam)} MB) o transferencia (${round2(needBwGb)} GB) excede tier ${tiers[0].name}.`;
        }
      }
    } else if (prov.providerId === 'mongodb-atlas') {
      const needStorageMb = consumption.estimatedMongoStorageMb;
      const needOpsSec = consumption.estimatedPeakMongoOpsSec;
      const matched = tiers.find((t) => (t.storageMb || 0) >= needStorageMb && (t.opsPerSec || 0) >= needOpsSec) || tiers[tiers.length - 1];
      selectedTier = matched;
      const idx = tiers.indexOf(matched);
      nextTier = tiers[idx + 1] || null;
      if (idx > 0) {
        upgradeRequired = true;
        optimizationFirst = needStorageMb <= 512;
        triggerReason = needStorageMb > 512
          ? `Almacenamiento estimado (${round2(needStorageMb)} MB) excede 512 MB de M0.`
          : `Ráfaga estimada (${round2(needOpsSec)} ops/s) excede referencia 100 ops/s de M0.`;
      }
    } else if (prov.providerId === 'supabase') {
      const needStorageMb = consumption.estimatedSupabaseStorageMb;
      const needEgressGb = consumption.estimatedSupabaseEgressGbMonth;
      const matched = tiers.find((t) => (t.storageMb || 0) >= needStorageMb && (t.egressGbMonth || 0) >= needEgressGb) || tiers[tiers.length - 1];
      selectedTier = matched;
      const idx = tiers.indexOf(matched);
      nextTier = tiers[idx + 1] || null;
      if (idx > 0) {
        upgradeRequired = true;
        optimizationFirst = true;
        triggerReason = `Almacenamiento (${round2(needStorageMb)} MB) o egress (${round2(needEgressGb)} GB) supera Supabase Free (1 GB / 5 GB).`;
      }
    } else if (prov.providerId === 'euler-stream') {
      const reqDay = consumption.estimatedEulerReqPerDay;
      const simWs = consumption.simultaneousSellers;
      const matched = tiers.find((t) => (t.requestsPerDay || 0) >= reqDay && (t.concurrentWebSockets || 0) >= simWs) || tiers[tiers.length - 1];
      selectedTier = matched;
      const idx = tiers.indexOf(matched);
      nextTier = tiers[idx + 1] || null;
      if (idx > 0) {
        upgradeRequired = true;
        triggerReason = `LIVE simultáneos (${simWs}) o solicitudes/día (${Math.round(reqDay)}) exceden Euler Community (25 WS / 1,500 req/día).`;
      }
    } else if (prov.providerId === 'brevo') {
      const emailsDay = consumption.estimatedEmailsPerDay;
      const matched = tiers.find((t) => !t.emailsPerDay || t.emailsPerDay >= emailsDay) || tiers[tiers.length - 1];
      selectedTier = matched;
      const idx = tiers.indexOf(matched);
      nextTier = tiers[idx + 1] || null;
      if (idx > 0) {
        upgradeRequired = true;
        optimizationFirst = true;
        triggerReason = `Correos/día estimados (${round2(emailsDay)}) superan 300/día de Brevo Free.`;
      }
    }

    const basePriceUsd = tiers[0]?.monthlyPriceUsd || 0;
    const stepPriceUsd = selectedTier.monthlyPriceUsd || 0;
    const incrementalCostUsd = round2(Math.max(0, stepPriceUsd - basePriceUsd));

    results.push({
      providerId: prov.providerId,
      providerName: prov.name,
      currentReferenceTier: tiers[0].name,
      recommendedTier: selectedTier.name,
      nextTierName: nextTier ? nextTier.name : null,
      nextTierMonthlyUsd: nextTier ? nextTier.monthlyPriceUsd : null,
      estimatedMonthlyUsd: stepPriceUsd,
      incrementalCostUsd,
      upgradeRequired,
      optimizationFirst,
      triggerReason,
      optimizationsBeforeUpgrade: prov.optimizationsBeforeUpgrade || [],
      alternatives: prov.alternatives || [],
    });
  }

  return results;
}

function simulateEconomicActivity(rawParams = {}, economicConfig = {}, options = {}) {
  const params = normalizeSimParams(rawParams);
  const rate = Number(economicConfig.exchangeRateHnl) > 0 ? Number(economicConfig.exchangeRateHnl) : 27;
  const uncertaintyPct = Number(economicConfig.uncertaintyFactorPercent) >= 0 ? Number(economicConfig.uncertaintyFactorPercent) : 25;
  const uncertaintyMult = 1 + uncertaintyPct / 100;

  // Consumo acumulado estimado (nunca afirmar certeza absoluta cuando excede evidencia)
  const totalStreamsMonth = params.activeSellersMonthly * params.streamsPerSellerMonth;
  const totalLiveHoursMonth = round2(totalStreamsMonth * params.hoursPerStream);

  // Transferencia Socket.IO JSON estimada (23.4 MB/h/vendedor * pestañas)
  const socketTransferMbMonth = totalLiveHoursMonth * INFRA06_CALIBRATION.socketTransferMbPerHourPerSeller * params.simultaneousTabsPerSeller;
  const estimatedSocketTransferGbMonth = round2(socketTransferMbMonth / 1024);

  // Tráfico HTTP estimado de compradores activos + dashboard
  const estimatedHttpTransferGbMonth = round2(((params.activeBuyersMonthly * 2.5) + (params.adminDashboardHoursMonth * 12)) / 1024);

  // RAM pico estimada (base 96 MB + 4.9 MB * vendedores simultáneos * factor incertidumbre)
  const rawPeakRamMb = INFRA06_CALIBRATION.baseRamMb.value + (params.simultaneousSellers * INFRA06_CALIBRATION.incrementalRamPerSellerMb.value);
  const estimatedPeakRamWithUncertaintyMb = round2(rawPeakRamMb * uncertaintyMult);

  // Almacenamiento MongoDB estimado: base sistema/telemetría (35 MB) + productos + reservas + usuarios
  const totalProducts = params.registeredSellers * params.productsPerSeller;
  const totalReservationsMonth = totalStreamsMonth * params.reservationsPerStream;
  const estimatedMongoStorageMb = round2(
    35 + (totalProducts * 0.004) + (totalReservationsMonth * 0.003) + (params.registeredBuyers * 0.0015),
  );

  // Ops/s pico en MongoDB durante ráfaga simultánea
  const commentsPerSecGlobal = (params.simultaneousSellers * params.commentsPerMinute) / 60;
  const estimatedPeakMongoOpsSec = round2((commentsPerSecGlobal * 3.5) + (params.simultaneousSellers * 2));

  // Almacenamiento Supabase: comprobantes (~150 KB c/u) + imágenes catálogo si aplica
  const estimatedSupabaseStorageMb = round2(
    ((params.receiptsPerMonth * 150) + (totalProducts * params.imagesPerProduct * params.avgImageSizeKb)) / 1024,
  );
  const estimatedSupabaseEgressGbMonth = round2(((params.receiptsPerMonth * 150 * 2) + (params.activeBuyersMonthly * 8 * 180)) / (1024 * 1024));

  // Euler Stream: 2 solicitudes de firma/conexión por transmisión + reconexiones (1.3x)
  const avgStreamsDay = totalStreamsMonth / params.activeDaysPerMonth;
  const estimatedEulerReqPerDay = round2(avgStreamsDay * 2.6);

  // Brevo correos diarios promedio
  const estimatedEmailsPerDay = round2(params.emailsPerMonth / params.activeDaysPerMonth);

  const consumption = {
    simultaneousSellers: params.simultaneousSellers,
    totalStreamsMonth,
    totalLiveHoursMonth,
    estimatedSocketTransferGbMonth,
    estimatedHttpTransferGbMonth,
    rawPeakRamMb: round2(rawPeakRamMb),
    estimatedPeakRamWithUncertaintyMb,
    estimatedMongoStorageMb,
    estimatedPeakMongoOpsSec,
    estimatedSupabaseStorageMb,
    estimatedSupabaseEgressGbMonth,
    estimatedEulerReqPerDay,
    estimatedEmailsPerDay,
  };

  const tierEvaluations = evaluateTierSteps(consumption);

  // Costos fijos y variables tecnológicos calculados en centavos
  let fixedTechCents = 0;
  let variableTechCents = 0;

  for (const ev of tierEvaluations) {
    const isVar = ev.providerId === 'supabase' || ev.providerId === 'euler-stream' || ev.providerId === 'brevo';
    if (isVar) variableTechCents += toCents(ev.estimatedMonthlyUsd);
    else fixedTechCents += toCents(ev.estimatedMonthlyUsd);
  }

  // Sumar rubros manuales configurados por el administrador (separando no tecnológicos y extraordinarios)
  let nonTechCents = 0;
  let extraordinaryCents = 0;
  const customItems = Array.isArray(economicConfig.customCostItems) ? economicConfig.customCostItems : [];
  for (const item of customItems) {
    const amt = Number(item.amountUsd) || 0;
    const monthlyEquivalent = item.billingPeriod === 'annual' ? amt / 12 : amt;
    if (item.category === 'fixed_tech') fixedTechCents += toCents(monthlyEquivalent);
    else if (item.category === 'variable_tech') variableTechCents += toCents(monthlyEquivalent);
    else if (item.category === 'extraordinary') extraordinaryCents += toCents(monthlyEquivalent);
    else if (item.category === 'non_tech_operating') nonTechCents += toCents(monthlyEquivalent);
  }

  const techSubtotalCents = fixedTechCents + variableTechCents;
  const taxesPct = Number(economicConfig.applicableTaxesPercent) || 0;
  const feesPct = Number(economicConfig.paymentFeesPercent) || 0;
  const taxesAndFeesCents = Math.round((techSubtotalCents * (taxesPct + feesPct)) / 100);
  const discountsCents = Math.min(techSubtotalCents, toCents(economicConfig.monthlyDiscountsUsd || 0));
  const netTechMonthlyCents = Math.max(0, techSubtotalCents + taxesAndFeesCents - discountsCents);

  const totalWithNonTechCents = netTechMonthlyCents + nonTechCents + extraordinaryCents;
  const netTechMonthlyUsd = fromCents(netTechMonthlyCents);
  const totalWithNonTechUsd = fromCents(totalWithNonTechCents);

  const costPerActiveSellerUsd = params.activeSellersMonthly > 0
    ? round2(netTechMonthlyUsd / params.activeSellersMonthly)
    : null;

  // Costo marginal calculado simulando +1 vendedor activo (sin recursión infinita)
  let marginalCostNextSellerUsd = null;
  if (!options.skipMarginal) {
    const nextSim = simulateEconomicActivity(
      {
        ...params,
        registeredSellers: params.registeredSellers + 1,
        activeSellersMonthly: params.activeSellersMonthly + 1,
      },
      economicConfig,
      { skipMarginal: true },
    );
    marginalCostNextSellerUsd = round2(Math.max(0, nextSim.costs.netTechMonthlyUsd - netTechMonthlyUsd));
  }

  const firstUpgrade = tierEvaluations.find((t) => t.upgradeRequired) || null;
  const exceedsSustainedProven = params.simultaneousSellers > INFRA06_CALIBRATION.sustainedProvenSellers;
  const exceedsLocalBurstProven = params.simultaneousSellers > INFRA06_CALIBRATION.shortBurstProvenSellers;

  return {
    params,
    exchangeRateHnl: rate,
    uncertaintyFactorPercent: uncertaintyPct,
    consumption,
    tierEvaluations,
    firstBottleneckProvider: firstUpgrade ? firstUpgrade.providerName : 'Ninguno (dentro de capas gratuitas)',
    exceedsSustainedProven,
    exceedsProvenCapacity: exceedsLocalBurstProven,
    validationWarning: exceedsLocalBurstProven
      ? `Proyección no validada: ${params.simultaneousSellers} vendedores simultáneos superan los ${INFRA06_CALIBRATION.shortBurstProvenSellers} probados en laboratorio local.`
      : exceedsSustainedProven
        ? `Capacidad sostenida validada hasta ${INFRA06_CALIBRATION.sustainedProvenSellers} vendedores (30 min); ${params.simultaneousSellers} simultáneos solo cuentan con prueba corta de 3 min o estimación.`
        : null,
    costs: {
      fixedTechUsd: fromCents(fixedTechCents),
      variableTechUsd: fromCents(variableTechCents),
      taxesAndFeesUsd: fromCents(taxesAndFeesCents),
      discountsUsd: fromCents(discountsCents),
      netTechMonthlyUsd,
      netTechMonthlyHnl: convertUsdToHnl(netTechMonthlyUsd, rate),
      extraordinaryUsd: fromCents(extraordinaryCents),
      nonTechOperatingUsd: fromCents(nonTechCents),
      totalMonthlyAllUsd: totalWithNonTechUsd,
      totalMonthlyAllHnl: convertUsdToHnl(totalWithNonTechUsd, rate),
      costPerActiveSellerUsd,
      costPerActiveSellerHnl: convertUsdToHnl(costPerActiveSellerUsd, rate),
      marginalCostNextSellerUsd,
      marginalCostNextSellerHnl: convertUsdToHnl(marginalCostNextSellerUsd, rate),
    },
    provenance: {
      ramModel: 'ESTIMADO (base 96 MB REAL + 4.9 MB/vend ESTIMADO)',
      transferModel: 'CALCULADO (payload JSON 23.4 MB/h/vend; no equivale a tráfico TCP facturado)',
      pricingModel: 'PROVEEDOR (precios públicos oficiales consultados 2026-12-23)',
    },
  };
}

function buildStandardScenarios(economicConfig = {}, profile = 'normal') {
  const prof = PROFILE_DEFAULTS[profile] || PROFILE_DEFAULTS.normal;
  return SCENARIO_PRESETS.map((registeredSellers) => {
    const activeSellersMonthly = Math.max(1, Math.round(registeredSellers * prof.activeRatio));
    const simultaneousSellers = Math.max(1, Math.round(activeSellersMonthly * prof.simultaneousRatio));
    const sim = simulateEconomicActivity(
      {
        registeredSellers,
        activeSellersMonthly,
        simultaneousSellers,
        registeredBuyers: registeredSellers * 25,
        activeBuyersMonthly: activeSellersMonthly * 15,
        simultaneousBuyers: simultaneousSellers * 8,
        streamsPerSellerMonth: prof.streamsPerSellerMonth,
        hoursPerStream: prof.hoursPerStream,
        activeDaysPerMonth: prof.activeDaysPerMonth,
        commentsPerMinute: prof.commentsPerMinute,
        reservationsPerStream: prof.reservationsPerStream,
        productsPerSeller: prof.productsPerSeller,
        imagesPerProduct: prof.imagesPerProduct,
        avgImageSizeKb: prof.avgImageSizeKb,
        receiptsPerMonth: activeSellersMonthly * prof.streamsPerSellerMonth * 3,
        emailsPerMonth: activeSellersMonthly * 35,
        simultaneousTabsPerSeller: prof.simultaneousTabsPerSeller,
        adminDashboardHoursMonth: 20,
      },
      economicConfig,
    );
    return {
      registeredSellers,
      activeSellersMonthly,
      simultaneousSellers,
      profile,
      validatedProjection: !sim.exceedsProvenCapacity,
      firstBottleneckProvider: sim.firstBottleneckProvider,
      netTechMonthlyUsd: sim.costs.netTechMonthlyUsd,
      netTechMonthlyHnl: sim.costs.netTechMonthlyHnl,
      costPerActiveSellerUsd: sim.costs.costPerActiveSellerUsd,
      marginalCostNextSellerUsd: sim.costs.marginalCostNextSellerUsd,
      estimatedPeakRamMb: sim.consumption.estimatedPeakRamWithUncertaintyMb,
      estimatedMongoStorageMb: sim.consumption.estimatedMongoStorageMb,
      estimatedSupabaseStorageMb: sim.consumption.estimatedSupabaseStorageMb,
      estimatedTransferGbMonth: round2(sim.consumption.estimatedSocketTransferGbMonth + sim.consumption.estimatedHttpTransferGbMonth),
    };
  });
}

module.exports = {
  INFRA06_CALIBRATION,
  SCENARIO_PRESETS,
  PROFILE_DEFAULTS,
  toCents,
  fromCents,
  round2,
  convertUsdToHnl,
  convertHnlToUsd,
  normalizeSimParams,
  evaluateTierSteps,
  simulateEconomicActivity,
  buildStandardScenarios,
};
