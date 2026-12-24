const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const http = require('node:http');
const mongoose = require('mongoose');

const { simulateProfitability } = require('../src/infra/profitabilityEngine');
const profitabilityService = require('../src/infra/profitabilityService');
const infraRoutes = require('../src/infra/infraRoutes');

const baseCfg = { exchangeRateHnl: 27, uncertaintyFactorPercent: 25 };

test('INFRA-08: costos e ingresos cero y vendedores exclusivamente gratuitos', () => {
  const res = simulateProfitability(
    { freeSellers: 20, payingSellers: 0, founderSellers: 0, marketingMonthlyUsd: 0, contingencyMonthlyUsd: 0 },
    baseCfg,
    { header: { providersWithUnknownCosts: 1 } },
  );
  assert.equal(res.saasMetrics.mrrUsd, 0);
  assert.equal(res.profitability.breakEvenPayingSellers, null);
  assert.equal(res.costAudit.costCompleteness, 'partial');
  assert.equal(res.costAudit.hasUnknownProviderCosts, true);
});

test('INFRA-08: planes mixtos, descuentos, comisiones, conversion USD/HNL y L 99/199/299', () => {
  const res = simulateProfitability(
    {
      monetizationModel: 'hybrid_sub_commission',
      freeSellers: 50,
      payingSellers: 30,
      founderSellers: 25,
      avgMonthlyPriceHnl: 199,
      commissionPercent: 1.5,
      avgMonthlyGmvPerSellerHnl: 4000,
      promoDiscountPercent: 10,
      paymentGatewayFeePercent: 3.5,
      ownerTargetMonthlyHnl: 20000,
    },
    baseCfg,
  );
  assert.ok(res.saasMetrics.mrrUsd > 0);
  assert.equal(res.saasMetrics.mrrHnl, Math.round(res.saasMetrics.mrrUsd * 27 * 100) / 100);
  assert.ok(res.saasMetrics.commissionGrossHnl > 0);
  assert.ok(res.saasMetrics.discountsHnl > 0);
  assert.equal(res.priceComparison.length, 3);
  assert.deepEqual(res.priceComparison.map((p) => p.priceHnl), [99, 199, 299]);
  assert.ok(res.ownerGoal.payingSellersForOwnerGoal > 0);
});

test('INFRA-08: guarda contra churn 0% en LTV, referidos L 1 y Euler pagado', () => {
  const zeroChurn = simulateProfitability({ monthlyChurnPercent: 0, payingSellers: 10 }, baseCfg);
  assert.equal(zeroChurn.acquisition.ltvUsd, null);

  const withEuler = simulateProfitability(
    { payingSellers: 10, referralRewardRegisteredBuyerHnl: 1, referralReferredBuyersMonth: 200, forceEulerPaid: true },
    baseCfg,
  );
  assert.ok(withEuler.profitability.techMonthlyUsd >= 50);
  assert.equal(withEuler.referrals.referredBuyers, 200);
  assert.ok(withEuler.referrals.totalReferralOutlayHnl >= 200);
});

test('INFRA-08: proyecciones 24 meses y advertencia al superar capacidad probada', () => {
  const res = simulateProfitability(
    { freeSellers: 80, payingSellers: 40, founderSellers: 25, simultaneousRatioPercent: 30, projectionHorizonMonths: 24 },
    baseCfg,
  );
  assert.equal(res.timeline.length, 24);
  assert.equal(res.profitability.exceedsProvenCapacity, true);
  assert.ok(res.profitability.capacityWarning.includes('Proyección no validada'));
});

test('INFRA-08: rutas /api/admin/infra/profitability exigen autenticacion administrativa', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/admin/infra', infraRoutes);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/admin/infra/profitability`);
    assert.equal(res.status, 401);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('INFRA-08: persistencia rechaza si MongoDB no esta conectado', async () => {
  if (mongoose.connection.readyState !== 1) {
    await assert.rejects(
      () => profitabilityService.saveScenario({ name: 'Test', params: {} }),
      (err) => err.status === 503,
    );
  }
});
