const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const http = require('node:http');
const mongoose = require('mongoose');

const {
  toCents,
  fromCents,
  convertUsdToHnl,
  convertHnlToUsd,
  simulateEconomicActivity,
  buildStandardScenarios,
} = require('../src/infra/costEngine');
const costService = require('../src/infra/costService');
const infraRoutes = require('../src/infra/infraRoutes');

test('INFRA-07: conversion USD/HNL y redondeo monetario sin deriva', () => {
  assert.equal(convertUsdToHnl(1, 27), 27);
  assert.equal(convertUsdToHnl(19.99, 27), 539.73);
  assert.equal(convertHnlToUsd(270, 27), 10);
  assert.equal(fromCents(toCents(0.1) + toCents(0.2)), 0.3);
});

test('INFRA-07: simulacion 5 vendedores en capas gratuitas vs 250 vendedores superando limites', () => {
  const cfg = { exchangeRateHnl: 27, uncertaintyFactorPercent: 25, applicableTaxesPercent: 0, paymentFeesPercent: 0 };
  const sim5 = simulateEconomicActivity(
    {
      registeredSellers: 5,
      activeSellersMonthly: 5,
      simultaneousSellers: 5,
      streamsPerSellerMonth: 4,
      hoursPerStream: 1.5,
      emailsPerMonth: 100,
    },
    cfg,
  );
  assert.equal(sim5.costs.netTechMonthlyUsd, 0);
  assert.equal(sim5.exceedsProvenCapacity, false);

  const sim250 = simulateEconomicActivity(
    {
      registeredSellers: 250,
      activeSellersMonthly: 180,
      simultaneousSellers: 60,
      streamsPerSellerMonth: 10,
      hoursPerStream: 2.5,
      emailsPerMonth: 12000,
    },
    cfg,
  );
  assert.equal(sim250.exceedsProvenCapacity, true);
  assert.ok(sim250.validationWarning.includes('Proyección no validada'));
  assert.ok(sim250.costs.netTechMonthlyUsd > 0);
  assert.ok(sim250.tierEvaluations.some((t) => t.upgradeRequired));
});

test('INFRA-07: separacion de costos no tecnologicos y calculo marginal', () => {
  const cfg = {
    exchangeRateHnl: 27,
    uncertaintyFactorPercent: 25,
    customCostItems: [
      { itemId: 'mkt', label: 'Pauta', category: 'non_tech_operating', amountUsd: 100, billingPeriod: 'monthly' },
      { itemId: 'ext', label: 'Migracion', category: 'extraordinary', amountUsd: 50, billingPeriod: 'one_time' },
    ],
  };
  const sim = simulateEconomicActivity({ registeredSellers: 5, activeSellersMonthly: 5, simultaneousSellers: 5 }, cfg);
  assert.equal(sim.costs.nonTechOperatingUsd, 100);
  assert.equal(sim.costs.extraordinaryUsd, 50);
  assert.equal(sim.costs.netTechMonthlyUsd, 0);
  assert.equal(sim.costs.totalMonthlyAllUsd, 150);
  assert.equal(typeof sim.costs.marginalCostNextSellerUsd, 'number');
});

test('INFRA-07: escenarios estandar de 5 a 1,000 vendedores', () => {
  const scenarios = buildStandardScenarios({ exchangeRateHnl: 27 }, 'normal');
  assert.deepEqual(
    scenarios.map((s) => s.registeredSellers),
    [5, 10, 25, 50, 100, 250, 500, 1000],
  );
  const s5 = scenarios.find((s) => s.registeredSellers === 5);
  const s1000 = scenarios.find((s) => s.registeredSellers === 1000);
  assert.equal(s5.validatedProjection, true);
  assert.equal(s1000.validatedProjection, false);
});

test('INFRA-07: rutas /api/admin/infra/costs exigen autenticacion administrativa', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/admin/infra', infraRoutes);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/admin/infra/costs`);
    assert.equal(res.status, 401);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('INFRA-07: updateEconomicConfig valida entradas invalidas cuando DB no esta lista', async () => {
  const prevState = mongoose.connection.readyState;
  assert.ok([0, 1, 2, 3].includes(prevState));
  if (prevState !== 1) {
    await assert.rejects(
      () => costService.updateEconomicConfig({ exchangeRateHnl: -5 }),
      (err) => err.status === 503 || err.status === 400,
    );
  }
});
