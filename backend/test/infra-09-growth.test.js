const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const http = require('node:http');

const {
  GROWTH_STAGES,
  buildGrowthStages,
  planFounderSlots,
  buildSaturationProjection,
  buildRecommendationsAndUpgrades,
} = require('../src/infra/growthEngine');
const { simulateProfitability } = require('../src/infra/profitabilityEngine');
const growthService = require('../src/infra/growthService');
const infraRoutes = require('../src/infra/infraRoutes');

test('INFRA-09: etapas de crecimiento 5 a 1,000 distinguen validadas, estimadas y bloqueadas', () => {
  const stages = buildGrowthStages({ exchangeRateHnl: 27, uncertaintyFactorPercent: 25 }, {}, 'base');
  assert.deepEqual(stages.map((s) => s.registeredSellers), GROWTH_STAGES);
  assert.equal(stages[0].stageStatus, 'validated_local_sim');
  assert.equal(stages[stages.length - 1].stageStatus, 'blocked_unvalidated');
  assert.ok(stages[stages.length - 1].additionalMonthlyCostUsd > 0);
});

test('INFRA-09: planificacion de cupos de fundadores evalua presupuesto y sostenibilidad', () => {
  const okPlan = planFounderSlots({ totalPlannedSlots: 100, stageEnabledSlots: 25, maxProgramBudgetUsd: 100, benefitMonths: 6 }, { exchangeRateHnl: 27 });
  assert.equal(okPlan.remainingSlots, 100);
  assert.equal(okPlan.sustainableWithinBudget, true);

  const overBudget = planFounderSlots({ totalPlannedSlots: 100, stageEnabledSlots: 100, maxProgramBudgetUsd: 20, benefitMonths: 6 }, { exchangeRateHnl: 27 });
  assert.equal(overBudget.sustainableWithinBudget, false);
  assert.ok(overBudget.payingSellersToOffset > 0);
});

test('INFRA-09: proyeccion de saturacion sin historial marca NO_DISPONIBLE', () => {
  const sat = buildSaturationProjection({ registeredSellers: { value: 0 }, livesStarted: { value: 0 } }, null, 12);
  assert.ok(sat.every((item) => item.observedTrendAvailable === false));
  assert.ok(sat.every((item) => item.estimatedExhaustionDate.includes('NO_DISPONIBLE')));
});

test('INFRA-09: recomendaciones y evaluacion economica de ampliaciones', () => {
  const stages = buildGrowthStages({ exchangeRateHnl: 27 }, {}, 'base');
  const { recommendations, upgradeEvaluations } = buildRecommendationsAndUpgrades({
    realMetrics: { registeredSellers: { value: 0 } },
    stages,
    economicConfig: { exchangeRateHnl: 27 },
  });
  assert.ok(recommendations.some((r) => r.id === 'rec-lab-validation'));
  assert.ok(recommendations.some((r) => r.id === 'rec-keep-free'));
  assert.equal(upgradeEvaluations.length, 3);
});

test('INFRA-09 Bloque A: auditoria de referidos y escalones dinamicos en metas del propietario', () => {
  const prof = simulateProfitability({ ownerTargetMonthlyHnl: 20000, payingSellers: 25, freeSellers: 50, founderSellers: 25 }, { exchangeRateHnl: 27 });
  assert.equal(prof.referrals.buyerRewardsHnl, 200);
  assert.equal(prof.referrals.sellerRewardsHnl, 200);
  assert.equal(prof.referrals.totalReferralOutlayHnl, 500);
  const goal50k = prof.ownerGoal.table.find((g) => g.goalHnl === 50000);
  const goal5k = prof.ownerGoal.table.find((g) => g.goalHnl === 5000);
  assert.ok(goal50k.requiredNetRevenueUsd > goal5k.requiredNetRevenueUsd);
});

test('INFRA-09: plataforma sin conexion MongoDB devuelve metricas NO_DISPONIBLE sin fallar', async () => {
  const real = await growthService.collectRealGrowthAndFunnel();
  assert.ok(real.metrics.registeredSellers);
  assert.ok(real.activeSellerDefinition.includes('actividad comercial'));
});

test('INFRA-09: rutas /api/admin/infra/growth exigen autenticacion administrativa', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/admin/infra', infraRoutes);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/admin/infra/growth`);
    assert.equal(res.status, 401);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
