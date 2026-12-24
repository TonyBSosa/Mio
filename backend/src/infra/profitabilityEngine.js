const {
  toCents,
  fromCents,
  round2,
  convertUsdToHnl,
  simulateEconomicActivity,
} = require('./costEngine');

// Planes comerciales hipotéticos editables (no activados para usuarios reales).
const DEFAULT_COMMERCIAL_PLANS = [
  {
    planId: 'fundador',
    name: 'Fundador',
    monthlyPriceHnl: 0,
    annualPriceHnl: 0,
    commissionPercent: 0,
    fixedFeePerTxHnl: 0,
    maxStreamsMonth: 12,
    maxHoursMonth: 24,
    maxProducts: 100,
    storageMb: 250,
    trialDays: 0,
    discountPercent: 100,
    extraSupportCostUsd: 0.5,
    features: ['Acceso anticipado', 'Cabina LIVE estándar'],
  },
  {
    planId: 'gratuito',
    name: 'Gratuito',
    monthlyPriceHnl: 0,
    annualPriceHnl: 0,
    commissionPercent: 0,
    fixedFeePerTxHnl: 0,
    maxStreamsMonth: 4,
    maxHoursMonth: 6,
    maxProducts: 25,
    storageMb: 50,
    trialDays: 0,
    discountPercent: 0,
    extraSupportCostUsd: 0.25,
    features: ['Vitrina básica', 'Límite mensual de transmisiones'],
  },
  {
    planId: 'basico',
    name: 'Básico',
    monthlyPriceHnl: 99,
    annualPriceHnl: 990,
    commissionPercent: 0,
    fixedFeePerTxHnl: 0,
    maxStreamsMonth: 12,
    maxHoursMonth: 24,
    maxProducts: 100,
    storageMb: 300,
    trialDays: 14,
    discountPercent: 0,
    extraSupportCostUsd: 0.5,
    features: ['Catálogo ampliado', 'Historial de reservas'],
  },
  {
    planId: 'profesional',
    name: 'Profesional',
    monthlyPriceHnl: 199,
    annualPriceHnl: 1990,
    commissionPercent: 1.5,
    fixedFeePerTxHnl: 0,
    maxStreamsMonth: 30,
    maxHoursMonth: 60,
    maxProducts: 500,
    storageMb: 1024,
    trialDays: 14,
    discountPercent: 0,
    extraSupportCostUsd: 1,
    features: ['Múltiples pestañas', 'Analítica comercial', 'Comisión preferencial'],
  },
  {
    planId: 'empresarial',
    name: 'Empresarial',
    monthlyPriceHnl: 299,
    annualPriceHnl: 2990,
    commissionPercent: 1,
    fixedFeePerTxHnl: 0,
    maxStreamsMonth: 60,
    maxHoursMonth: 150,
    maxProducts: 2000,
    storageMb: 5120,
    trialDays: 14,
    discountPercent: 0,
    extraSupportCostUsd: 2,
    features: ['Soporte prioritario', 'Catálogo extendido'],
  },
];

const FOUNDER_PRESETS = [25, 50, 100, 200];
const OWNER_GOAL_PRESETS_HNL = [5000, 10000, 20000, 30000, 50000];

function num(v, fallback, min = 0, max = 100000000) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function normalizeProfitabilityParams(raw = {}) {
  const regSellers = num(raw.registeredSellers, 100, 0, 100000);
  const freeSellers = Math.min(regSellers, num(raw.freeSellers, 50, 0, 100000));
  const payingSellers = num(raw.payingSellers, Math.max(0, regSellers - freeSellers), 0, 100000);
  const founderSellers = num(raw.founderSellers, 25, 0, 100000);

  return {
    monetizationModel: typeof raw.monetizationModel === 'string' ? raw.monetizationModel : 'hybrid_sub_commission',
    registeredSellers: regSellers,
    freeSellers,
    payingSellers,
    founderSellers,
    simultaneousRatioPercent: num(raw.simultaneousRatioPercent, 20, 1, 100),
    avgMonthlyPriceHnl: num(raw.avgMonthlyPriceHnl, 199, 0, 100000),
    annualSharePercent: num(raw.annualSharePercent, 15, 0, 100),
    annualDiscountPercent: num(raw.annualDiscountPercent, 16.67, 0, 80),
    avgMonthlyGmvPerSellerHnl: num(raw.avgMonthlyGmvPerSellerHnl, 4000, 0, 10000000),
    commissionPercent: num(raw.commissionPercent, 1.5, 0, 50),
    fixedFeePerTxHnl: num(raw.fixedFeePerTxHnl, 0, 0, 1000),
    avgTxPerActiveSellerMonth: num(raw.avgTxPerActiveSellerMonth, 20, 0, 10000),
    addOnRevenuePerPayingHnl: num(raw.addOnRevenuePerPayingHnl, 0, 0, 50000),
    extraordinaryRevenueHnl: num(raw.extraordinaryRevenueHnl, 0, 0, 10000000),
    promoDiscountPercent: num(raw.promoDiscountPercent, 0, 0, 100),
    refundRatePercent: num(raw.refundRatePercent, 1, 0, 50),
    salesTaxPercent: num(raw.salesTaxPercent, 0, 0, 50),
    paymentGatewayFeePercent: num(raw.paymentGatewayFeePercent, 3.5, 0, 30),
    // Costos operativos y tiempo del propietario (separando salida de efectivo vs costo de oportunidad)
    supportMonthlyUsd: num(raw.supportMonthlyUsd, 0, 0, 100000),
    marketingMonthlyUsd: num(raw.marketingMonthlyUsd, 25, 0, 100000),
    adminAccountingMonthlyUsd: num(raw.adminAccountingMonthlyUsd, 0, 0, 100000),
    contingencyMonthlyUsd: num(raw.contingencyMonthlyUsd, 10, 0, 100000),
    ownerHoursPerMonth: num(raw.ownerHoursPerMonth, 80, 0, 744),
    ownerOpportunityHourlyUsd: num(raw.ownerOpportunityHourlyUsd, 5, 0, 1000),
    ownerTargetMonthlyHnl: num(raw.ownerTargetMonthlyHnl, 20000, 0, 10000000),
    businessReservePercent: num(raw.businessReservePercent, 15, 0, 80),
    // Fundadores
    founderBenefitMode: typeof raw.founderBenefitMode === 'string' ? raw.founderBenefitMode : 'free_6m',
    founderPostDiscountPercent: num(raw.founderPostDiscountPercent, 30, 0, 100),
    founderMinMonthlyStreams: num(raw.founderMinMonthlyStreams, 4, 0, 100),
    founderChurnPercent: num(raw.founderChurnPercent, 6, 0, 100),
    founderHoursPerMonth: num(raw.founderHoursPerMonth, 8, 0, 200),
    founderSupportCostPerSellerUsd: num(raw.founderSupportCostPerSellerUsd, 0.5, 0, 100),
    // Adquisición & retención
    cacUsd: num(raw.cacUsd, 4, 0, 10000),
    freeToPaidConversionPercent: num(raw.freeToPaidConversionPercent, 12, 0, 100),
    monthlyChurnPercent: num(raw.monthlyChurnPercent, 6, 0, 100),
    // Referidos (ejemplo editable L 1 por comprador referido)
    referralRewardRegisteredBuyerHnl: num(raw.referralRewardRegisteredBuyerHnl, 1, 0, 1000),
    referralRewardActiveBuyerHnl: num(raw.referralRewardActiveBuyerHnl, 0, 0, 1000),
    referralRewardFirstPurchaseHnl: num(raw.referralRewardFirstPurchaseHnl, 0, 0, 1000),
    referralRewardSellerHnl: num(raw.referralRewardSellerHnl, 50, 0, 10000),
    referralMonthlyBudgetHnl: num(raw.referralMonthlyBudgetHnl, 500, 0, 1000000),
    referralReferredBuyersMonth: num(raw.referralReferredBuyersMonth, 200, 0, 1000000),
    referralActivationRatePercent: num(raw.referralActivationRatePercent, 35, 0, 100),
    referralFirstPurchaseRatePercent: num(raw.referralFirstPurchaseRatePercent, 15, 0, 100),
    referralReferredSellersMonth: num(raw.referralReferredSellersMonth, 4, 0, 10000),
    referralBalanceUsagePercent: num(raw.referralBalanceUsagePercent, 75, 0, 100),
    referralSubsidizedAdsHnl: num(raw.referralSubsidizedAdsHnl, 200, 0, 1000000),
    // Proyecciones
    newSellersPerMonth: num(raw.newSellersPerMonth, 12, 0, 10000),
    projectionHorizonMonths: [3, 6, 12, 24].includes(Number(raw.projectionHorizonMonths)) ? Number(raw.projectionHorizonMonths) : 12,
    forceEulerPaid: Boolean(raw.forceEulerPaid),
  };
}

function simulateFoundersProgram(params, economicConfig, unitCostPerSellerUsd) {
  const rate = economicConfig.exchangeRateHnl || 27;
  const modes = [
    { id: 'permanent_free', label: 'Gratis permanente', freeMonths: 24, discountAfterPct: 100 },
    { id: 'free_3m', label: 'Gratis 3 meses', freeMonths: 3, discountAfterPct: params.founderPostDiscountPercent },
    { id: 'free_6m', label: 'Gratis 6 meses', freeMonths: 6, discountAfterPct: params.founderPostDiscountPercent },
    { id: 'free_12m', label: 'Gratis 12 meses', freeMonths: 12, discountAfterPct: params.founderPostDiscountPercent },
    { id: 'activity_conditioned', label: 'Condicionado a actividad', freeMonths: 12, discountAfterPct: params.founderPostDiscountPercent },
    { id: 'permanent_discount', label: 'Descuento permanente fundador', freeMonths: 0, discountAfterPct: 50 },
  ];

  const activeFounders = Math.round(params.founderSellers * (1 - params.founderChurnPercent / 100));
  const simSimultaneous = Math.max(1, Math.round(activeFounders * (params.simultaneousRatioPercent / 100)));
  const infraSim = simulateEconomicActivity(
    {
      registeredSellers: params.founderSellers,
      activeSellersMonthly: activeFounders,
      simultaneousSellers: simSimultaneous,
      streamsPerSellerMonth: Math.max(1, Math.round(params.founderHoursPerMonth / 2)),
      hoursPerStream: 2,
    },
    economicConfig,
  );

  const supportMonthlyUsd = round2(activeFounders * params.founderSupportCostPerSellerUsd);
  const monthlyInfraUsd = infraSim.costs.netTechMonthlyUsd;
  const monthlyProgramCostUsd = fromCents(toCents(monthlyInfraUsd) + toCents(supportMonthlyUsd));
  const monthlyPriceUsd = params.avgMonthlyPriceHnl / rate;
  const netContributionPerPayingUsd = Math.max(0.01, monthlyPriceUsd - unitCostPerSellerUsd);

  const modeComparisons = modes.map((m) => {
    const cumulative12mCostUsd = round2(monthlyProgramCostUsd * Math.min(12, Math.max(1, m.freeMonths || 12)));
    const payingNeededToFund = Math.ceil(monthlyProgramCostUsd / netContributionPerPayingUsd);
    return {
      modeId: m.id,
      label: m.label,
      freeMonths: m.freeMonths,
      monthlyProgramCostUsd,
      monthlyProgramCostHnl: convertUsdToHnl(monthlyProgramCostUsd, rate),
      cumulative12mCostUsd,
      cumulative12mCostHnl: convertUsdToHnl(cumulative12mCostUsd, rate),
      payingSellersNeededToFund: payingNeededToFund,
    };
  });

  const selected = modeComparisons.find((m) => m.modeId === params.founderBenefitMode) || modeComparisons[2];

  return {
    founderSellers: params.founderSellers,
    activeFounders,
    assumedSimultaneousFounders: simSimultaneous,
    monthlyInfraUsd,
    supportMonthlyUsd,
    monthlyProgramCostUsd,
    monthlyProgramCostHnl: convertUsdToHnl(monthlyProgramCostUsd, rate),
    payingSellersNeededToFund: selected.payingSellersNeededToFund,
    selectedMode: selected,
    modeComparisons,
    presetComparisons: FOUNDER_PRESETS.map((count) => {
      const active = Math.round(count * (1 - params.founderChurnPercent / 100));
      const estCostUsd = round2((active * params.founderSupportCostPerSellerUsd) + (count >= 100 ? 50 : 0));
      return {
        foundersCount: count,
        activeFounders: active,
        estimatedMonthlyCostUsd: estCostUsd,
        estimatedMonthlyCostHnl: convertUsdToHnl(estCostUsd, rate),
        payingSellersNeeded: Math.ceil(estCostUsd / netContributionPerPayingUsd),
      };
    }),
  };
}

function simulateReferrals(params, rate) {
  const activated = Math.round(params.referralReferredBuyersMonth * (params.referralActivationRatePercent / 100));
  const validPurchases = Math.round(params.referralReferredBuyersMonth * (params.referralFirstPurchaseRatePercent / 100));

  const buyerRegCostHnl = params.referralReferredBuyersMonth * params.referralRewardRegisteredBuyerHnl;
  const buyerActiveCostHnl = activated * params.referralRewardActiveBuyerHnl;
  const buyerPurchaseCostHnl = validPurchases * params.referralRewardFirstPurchaseHnl;
  const sellerRefCostHnl = params.referralReferredSellersMonth * params.referralRewardSellerHnl;

  const grossRewardsHnl = buyerRegCostHnl + buyerActiveCostHnl + buyerPurchaseCostHnl + sellerRefCostHnl;
  const effectiveRedeemedRewardsHnl = round2(grossRewardsHnl * (params.referralBalanceUsagePercent / 100));
  const totalReferralOutlayHnl = round2(effectiveRedeemedRewardsHnl + params.referralSubsidizedAdsHnl);
  const exceedsBudget = totalReferralOutlayHnl > params.referralMonthlyBudgetHnl;

  const unactivatedSharePct = round2(100 - params.referralFirstPurchaseRatePercent);
  const fraudRiskLevel =
    params.referralRewardRegisteredBuyerHnl > 0 && params.referralFirstPurchaseRatePercent < 20
      ? 'alto'
      : params.referralRewardRegisteredBuyerHnl > 0
        ? 'medio'
        : 'bajo';

  return {
    referredBuyers: params.referralReferredBuyersMonth,
    activatedBuyers: activated,
    validFirstPurchases: validPurchases,
    referredSellers: params.referralReferredSellersMonth,
    buyerRewardsHnl: round2(buyerRegCostHnl + buyerActiveCostHnl + buyerPurchaseCostHnl),
    sellerRewardsHnl: round2(sellerRefCostHnl),
    grossRewardsHnl: round2(grossRewardsHnl),
    effectiveRedeemedRewardsHnl,
    subsidizedAdsHnl: params.referralSubsidizedAdsHnl,
    totalReferralOutlayHnl,
    totalReferralOutlayUsd: round2(totalReferralOutlayHnl / rate),
    monthlyBudgetHnl: params.referralMonthlyBudgetHnl,
    exceedsBudget,
    unactivatedSharePct,
    fraudRiskLevel,
    fraudRiskNote:
      params.referralRewardRegisteredBuyerHnl > 0
        ? `Recompensar solo por registro (${params.referralRewardRegisteredBuyerHnl} HNL) expone ${unactivatedSharePct}% de costo sin compra efectiva.`
        : 'Sin recompensa por registro puro; menor riesgo de cuentas falsas.',
  };
}

function simulateProfitability(rawParams = {}, economicConfig = {}, costsDashboard = null) {
  const params = normalizeProfitabilityParams(rawParams);
  const rate = Number(economicConfig.exchangeRateHnl) > 0 ? Number(economicConfig.exchangeRateHnl) : 27;

  const totalActiveSellers = params.freeSellers + params.payingSellers + params.founderSellers;
  const simultaneousSellers = Math.max(1, Math.round(totalActiveSellers * (params.simultaneousRatioPercent / 100)));

  // Reutiliza costEngine.js (INFRA-07)
  const infraSim = simulateEconomicActivity(
    {
      registeredSellers: Math.max(params.registeredSellers, totalActiveSellers),
      activeSellersMonthly: totalActiveSellers,
      simultaneousSellers,
      streamsPerSellerMonth: 8,
      hoursPerStream: 2,
      emailsPerMonth: totalActiveSellers * 30,
    },
    economicConfig,
  );

  let techMonthlyUsd = infraSim.costs.netTechMonthlyUsd;
  if (params.forceEulerPaid && !infraSim.tierEvaluations.some((t) => t.providerId === 'euler-stream' && t.upgradeRequired)) {
    techMonthlyUsd = fromCents(toCents(techMonthlyUsd) + toCents(50));
  }

  // Ingresos brutos por modelo de monetización (en centavos HNL para precisión)
  const subUsersMonthly = Math.round(params.payingSellers * (1 - params.annualSharePercent / 100));
  const subUsersAnnual = params.payingSellers - subUsersMonthly;
  const monthlySubHnl = subUsersMonthly * params.avgMonthlyPriceHnl;
  const annualEquivalentMonthlyHnl = subUsersAnnual * params.avgMonthlyPriceHnl * (1 - params.annualDiscountPercent / 100);
  const subscriptionGrossHnl =
    params.monetizationModel === 'commission_only' ? 0 : monthlySubHnl + annualEquivalentMonthlyHnl;

  const commissionGrossHnl =
    params.monetizationModel === 'subscription_only'
      ? 0
      : params.payingSellers * params.avgMonthlyGmvPerSellerHnl * (params.commissionPercent / 100);

  const txFeeGrossHnl = params.payingSellers * params.avgTxPerActiveSellerMonth * params.fixedFeePerTxHnl;
  const addOnsGrossHnl = params.payingSellers * params.addOnRevenuePerPayingHnl;

  const recurringGrossHnl = subscriptionGrossHnl + commissionGrossHnl + txFeeGrossHnl + addOnsGrossHnl;
  const discountsHnl = recurringGrossHnl * (params.promoDiscountPercent / 100);
  const afterDiscountsHnl = Math.max(0, recurringGrossHnl - discountsHnl);
  const refundsHnl = afterDiscountsHnl * (params.refundRatePercent / 100);
  const taxesHnl = afterDiscountsHnl * (params.salesTaxPercent / 100);
  const gatewayFeesHnl = afterDiscountsHnl * (params.paymentGatewayFeePercent / 100);

  const netRecurringHnl = round2(Math.max(0, afterDiscountsHnl - refundsHnl - taxesHnl - gatewayFeesHnl));
  const netRecurringUsd = round2(netRecurringHnl / rate);
  const mrrUsd = netRecurringUsd;
  const arrUsd = round2(mrrUsd * 12);

  // Costos efectivos en efectivo (excluye tiempo del propietario si no hay salario real)
  const cashOperatingUsd = fromCents(
    toCents(params.supportMonthlyUsd) +
      toCents(params.marketingMonthlyUsd) +
      toCents(params.adminAccountingMonthlyUsd) +
      toCents(params.contingencyMonthlyUsd),
  );
  const referrals = simulateReferrals(params, rate);
  const cashTotalCostUsd = fromCents(toCents(techMonthlyUsd) + toCents(cashOperatingUsd) + toCents(referrals.totalReferralOutlayUsd));
  const ownerOpportunityCostUsd = round2(params.ownerHoursPerMonth * params.ownerOpportunityHourlyUsd);

  const operatingResultUsd = fromCents(toCents(netRecurringUsd) - toCents(cashTotalCostUsd));
  const grossMarginPercent = netRecurringUsd > 0 ? round2(((netRecurringUsd - techMonthlyUsd) / netRecurringUsd) * 100) : null;

  const arpaPayingUsd = params.payingSellers > 0 ? round2(netRecurringUsd / params.payingSellers) : 0;
  const arpaActiveUsd = totalActiveSellers > 0 ? round2(netRecurringUsd / totalActiveSellers) : 0;
  const marginalSellerCostUsd = infraSim.costs.marginalCostNextSellerUsd ?? 0;
  const contributionPerPayingUsd = Math.max(0, round2(arpaPayingUsd - marginalSellerCostUsd));
  const breakEvenPayingSellers =
    contributionPerPayingUsd > 0 && arpaPayingUsd > 0 ? Math.ceil(cashTotalCostUsd / contributionPerPayingUsd) : null;

  const freeSellerSubsidyUsd = round2(params.freeSellers * (infraSim.costs.costPerActiveSellerUsd ?? 0));

  // CAC / LTV (protección contra churn === 0)
  const churnRate = params.monthlyChurnPercent / 100;
  const retentionPercent = round2(100 - params.monthlyChurnPercent);
  const ltvUsd = churnRate > 0 && contributionPerPayingUsd > 0 ? round2(contributionPerPayingUsd / churnRate) : null;
  const ltvCacRatio = ltvUsd !== null && params.cacUsd > 0 ? round2(ltvUsd / params.cacUsd) : null;
  const paybackMonths = params.cacUsd > 0 && contributionPerPayingUsd > 0 ? round2(params.cacUsd / contributionPerPayingUsd) : null;

  const founders = simulateFoundersProgram(params, economicConfig, infraSim.costs.costPerActiveSellerUsd ?? 0);

  // Comparativa L 99 vs L 199 vs L 299 (recalculando escalones de infraestructura al escalar vendedores)
  const priceComparison = [99, 199, 299].map((priceHnl) => {
    const netPerUserHnl = priceHnl * (1 - (params.promoDiscountPercent + params.refundRatePercent + params.paymentGatewayFeePercent) / 100);
    const revUsd = round2((params.payingSellers * netPerUserHnl) / rate);
    const unitNetUsd = Math.max(0.01, (netPerUserHnl / rate) - marginalSellerCostUsd);
    const baseReq20k = Math.ceil(((20000 / rate) + cashTotalCostUsd) / unitNetUsd);
    const scaled20kInfra = simulateEconomicActivity(
      {
        registeredSellers: baseReq20k + params.freeSellers + params.founderSellers,
        activeSellersMonthly: baseReq20k + params.freeSellers + params.founderSellers,
        simultaneousSellers: Math.max(1, Math.round((baseReq20k + params.freeSellers + params.founderSellers) * (params.simultaneousRatioPercent / 100))),
      },
      economicConfig,
      { skipMarginal: true },
    );
    const scaled20kCostUsd = fromCents(toCents(scaled20kInfra.costs.netTechMonthlyUsd) + toCents(cashOperatingUsd) + toCents(referrals.totalReferralOutlayUsd));
    const reqFor20kHnl = Math.ceil(((20000 / rate) + scaled20kCostUsd) / unitNetUsd);
    return {
      priceHnl,
      priceUsd: round2(priceHnl / rate),
      projectedMrrUsd: revUsd,
      projectedMrrHnl: convertUsdToHnl(revUsd, rate),
      breakEvenSellers: Math.ceil(cashTotalCostUsd / unitNetUsd),
      sellersFor20kOwnerGoal: reqFor20kHnl,
    };
  });

  // Meta de independencia económica del propietario
  const targetOwnerUsd = round2(params.ownerTargetMonthlyHnl / rate);
  const reserveFactor = 1 - params.businessReservePercent / 100;
  const requiredProfitBeforeReserveUsd = reserveFactor > 0 ? round2(targetOwnerUsd / reserveFactor) : targetOwnerUsd;
  const requiredNetRevenueUsd = fromCents(toCents(cashTotalCostUsd) + toCents(requiredProfitBeforeReserveUsd));
  const payingSellersForOwnerGoal =
    contributionPerPayingUsd > 0 ? Math.ceil(requiredNetRevenueUsd / contributionPerPayingUsd) : null;

  const ownerGoalsTable = OWNER_GOAL_PRESETS_HNL.map((goalHnl) => {
    const goalUsd = goalHnl / rate;
    const reqProfit = reserveFactor > 0 ? goalUsd / reserveFactor : goalUsd;
    const initialReqRev = cashTotalCostUsd + reqProfit;
    const initialSellers = contributionPerPayingUsd > 0 ? Math.ceil(initialReqRev / contributionPerPayingUsd) : null;
    let adjustedReqRevUsd = round2(initialReqRev);
    let adjustedSellers = initialSellers;
    if (initialSellers !== null) {
      const totalProjected = initialSellers + params.freeSellers + params.founderSellers;
      const goalInfra = simulateEconomicActivity(
        {
          registeredSellers: totalProjected,
          activeSellersMonthly: totalProjected,
          simultaneousSellers: Math.max(1, Math.round(totalProjected * (params.simultaneousRatioPercent / 100))),
        },
        economicConfig,
        { skipMarginal: true },
      );
      const goalCashCost = fromCents(toCents(goalInfra.costs.netTechMonthlyUsd) + toCents(cashOperatingUsd) + toCents(referrals.totalReferralOutlayUsd));
      adjustedReqRevUsd = round2(goalCashCost + reqProfit);
      adjustedSellers = contributionPerPayingUsd > 0 ? Math.ceil(adjustedReqRevUsd / contributionPerPayingUsd) : null;
    }
    return {
      goalHnl,
      goalUsd: round2(goalUsd),
      requiredNetRevenueUsd: adjustedReqRevUsd,
      requiredNetRevenueHnl: convertUsdToHnl(adjustedReqRevUsd, rate),
      payingSellersNeeded: adjustedSellers,
    };
  });

  // Proyección mensual a 3, 6, 12 o 24 meses
  const timeline = [];
  let curFree = params.freeSellers;
  let curPaying = params.payingSellers;
  let cumulativeCashUsd = 0;

  for (let m = 1; m <= params.projectionHorizonMonths; m += 1) {
    const converted = Math.round(curFree * (params.freeToPaidConversionPercent / 100));
    const churned = Math.round(curPaying * (params.monthlyChurnPercent / 100));
    curFree = Math.max(0, curFree - converted + Math.round(params.newSellersPerMonth * 0.7));
    curPaying = Math.max(0, curPaying + converted - churned + Math.round(params.newSellersPerMonth * 0.3));

    const monthTotal = curFree + curPaying + params.founderSellers;
    const monthSimultaneous = Math.max(1, Math.round(monthTotal * (params.simultaneousRatioPercent / 100)));
    const monthInfra = simulateEconomicActivity(
      {
        registeredSellers: monthTotal,
        activeSellersMonthly: monthTotal,
        simultaneousSellers: monthSimultaneous,
      },
      economicConfig,
      { skipMarginal: true },
    );
    const monthRevUsd = round2(curPaying * arpaPayingUsd);
    const monthCostUsd = round2(monthInfra.costs.netTechMonthlyUsd + cashOperatingUsd);
    const monthNetUsd = round2(monthRevUsd - monthCostUsd);
    cumulativeCashUsd = round2(cumulativeCashUsd + monthNetUsd);

    timeline.push({
      month: m,
      freeSellers: curFree,
      payingSellers: curPaying,
      simultaneousSellers: monthSimultaneous,
      revenueUsd: monthRevUsd,
      costUsd: monthCostUsd,
      netCashFlowUsd: monthNetUsd,
      cumulativeCashUsd,
      exceedsProvenCapacity: monthInfra.exceedsProvenCapacity,
      bottleneck: monthInfra.firstBottleneckProvider,
    });
  }

  const unknownProvidersCount = costsDashboard?.header?.providersWithUnknownCosts ?? 0;

  return {
    updatedAt: new Date().toISOString(),
    exchangeRateHnl: rate,
    costAudit: {
      hasUnknownProviderCosts: unknownProvidersCount > 0,
      unknownProvidersCount,
      costCompleteness: unknownProvidersCount > 0 ? 'partial' : 'complete',
      note:
        unknownProvidersCount > 0
          ? `Existen ${unknownProvidersCount} proveedor(es) sin tarifa contractual confirmada; el costo mostrado es parcial y usa referencia pública.`
          : 'Costos de proveedores confirmados.',
    },
    params,
    saasMetrics: {
      mrrUsd,
      mrrHnl: convertUsdToHnl(mrrUsd, rate),
      arrUsd,
      arrHnl: convertUsdToHnl(arrUsd, rate),
      arpaPayingUsd,
      arpaActiveUsd,
      commissionGrossHnl: round2(commissionGrossHnl),
      subscriptionGrossHnl: round2(subscriptionGrossHnl),
      addOnsGrossHnl: round2(addOnsGrossHnl),
      extraordinaryRevenueHnl: params.extraordinaryRevenueHnl,
      discountsHnl: round2(discountsHnl),
      refundsHnl: round2(refundsHnl),
      taxesHnl: round2(taxesHnl),
      gatewayFeesHnl: round2(gatewayFeesHnl),
      sourceType: 'SIMULADO',
    },
    profitability: {
      techMonthlyUsd,
      cashOperatingUsd,
      referralCostUsd: referrals.totalReferralOutlayUsd,
      cashTotalCostUsd,
      cashTotalCostHnl: convertUsdToHnl(cashTotalCostUsd, rate),
      ownerOpportunityCostUsd,
      operatingResultUsd,
      operatingResultHnl: convertUsdToHnl(operatingResultUsd, rate),
      grossMarginPercent,
      contributionPerPayingUsd,
      breakEvenPayingSellers,
      freeSellerSubsidyUsd,
      firstBottleneckProvider: infraSim.firstBottleneckProvider,
      exceedsProvenCapacity: infraSim.exceedsProvenCapacity,
      capacityWarning: infraSim.validationWarning,
    },
    acquisition: {
      cacUsd: params.cacUsd,
      conversionPercent: params.freeToPaidConversionPercent,
      churnPercent: params.monthlyChurnPercent,
      retentionPercent,
      ltvUsd,
      ltvNote: ltvUsd === null ? 'No calculable con churn 0% o margen nulo (evita infinito).' : 'LTV simulado bajo supuestos editables.',
      ltvCacRatio,
      paybackMonths,
      scenarios: [
        { name: 'Conservador', churnPct: 10, conversionPct: 6 },
        { name: 'Base', churnPct: params.monthlyChurnPercent, conversionPct: params.freeToPaidConversionPercent },
        { name: 'Optimista', churnPct: 3, conversionPct: 20 },
      ],
    },
    founders,
    referrals,
    priceComparison,
    ownerGoal: {
      targetMonthlyHnl: params.ownerTargetMonthlyHnl,
      targetMonthlyUsd: targetOwnerUsd,
      requiredNetRevenueUsd,
      requiredNetRevenueHnl: convertUsdToHnl(requiredNetRevenueUsd, rate),
      payingSellersForOwnerGoal,
      table: ownerGoalsTable,
      disclaimer: 'Proyección simulada sujeta a conversión, retención y precios finales; no constituye ingreso garantizado.',
    },
    timeline,
  };
}

module.exports = {
  DEFAULT_COMMERCIAL_PLANS,
  FOUNDER_PRESETS,
  OWNER_GOAL_PRESETS_HNL,
  normalizeProfitabilityParams,
  simulateFoundersProgram,
  simulateReferrals,
  simulateProfitability,
};
