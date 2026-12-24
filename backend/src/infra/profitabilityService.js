const mongoose = require('mongoose');
const InfraProfitabilityScenario = require('../models/infraProfitabilityScenario');
const costService = require('./costService');
const { DEFAULT_COMMERCIAL_PLANS, simulateProfitability } = require('./profitabilityEngine');

const MAX_PROFITABILITY_SCENARIOS = 50;

function assertDbReady() {
  if (mongoose.connection.readyState !== 1) {
    throw Object.assign(new Error('Base de datos no disponible'), {
      status: 503,
      mensaje: 'Base de datos no disponible para guardar escenarios de rentabilidad',
    });
  }
}

async function listScenarios() {
  if (mongoose.connection.readyState !== 1) return [];
  try {
    return await InfraProfitabilityScenario.find({}).sort({ createdAt: -1 }).limit(MAX_PROFITABILITY_SCENARIOS).lean();
  } catch {
    return [];
  }
}

async function getProfitabilityDashboard(rawParams = {}) {
  const [economicConfig, costsDash, savedScenarios] = await Promise.all([
    costService.getEconomicConfig(),
    costService.getCostsDashboard('normal'),
    listScenarios(),
  ]);

  const simulation = simulateProfitability(rawParams, economicConfig, costsDash);

  return {
    ...simulation,
    commercialPlans: DEFAULT_COMMERCIAL_PLANS,
    savedScenarios,
  };
}

async function simulate(rawParams = {}) {
  const [economicConfig, costsDash] = await Promise.all([
    costService.getEconomicConfig(),
    costService.getCostsDashboard('normal'),
  ]);
  return simulateProfitability(rawParams, economicConfig, costsDash);
}

async function saveScenario(payload = {}, actor = {}) {
  assertDbReady();
  const count = await InfraProfitabilityScenario.countDocuments({});
  if (count >= MAX_PROFITABILITY_SCENARIOS) {
    throw Object.assign(new Error('Límite de escenarios'), {
      status: 400,
      mensaje: `Máximo ${MAX_PROFITABILITY_SCENARIOS} escenarios de rentabilidad guardados`,
    });
  }

  const name = typeof payload.name === 'string' ? payload.name.trim().slice(0, 120) : '';
  if (!name) {
    throw Object.assign(new Error('Nombre requerido'), {
      status: 400,
      mensaje: 'El escenario requiere un nombre descriptivo',
    });
  }

  const sim = await simulate(payload.params || {});
  const created = await InfraProfitabilityScenario.create({
    name,
    notes: typeof payload.notes === 'string' ? payload.notes.trim().slice(0, 400) : '',
    params: sim.params,
    resultSummary: {
      mrrUsd: sim.saasMetrics.mrrUsd,
      totalCostUsd: sim.profitability.cashTotalCostUsd,
      operatingResultUsd: sim.profitability.operatingResultUsd,
      breakEvenPayingSellers: sim.profitability.breakEvenPayingSellers,
      exchangeRateUsed: sim.exchangeRateHnl,
    },
    createdBy: actor.id || null,
  });

  return created.toObject();
}

async function duplicateScenario(id, actor = {}) {
  assertDbReady();
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw Object.assign(new Error('ID inválido'), { status: 400, mensaje: 'Identificador de escenario inválido' });
  }
  const source = await InfraProfitabilityScenario.findById(id).lean();
  if (!source) {
    throw Object.assign(new Error('No encontrado'), { status: 404, mensaje: 'Escenario no encontrado' });
  }
  return saveScenario(
    {
      name: `${source.name} (copia)`.slice(0, 120),
      notes: source.notes,
      params: source.params,
    },
    actor,
  );
}

async function deleteScenario(id) {
  assertDbReady();
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw Object.assign(new Error('ID inválido'), { status: 400, mensaje: 'Identificador de escenario inválido' });
  }
  const deleted = await InfraProfitabilityScenario.findByIdAndDelete(id).lean();
  if (!deleted) {
    throw Object.assign(new Error('No encontrado'), { status: 404, mensaje: 'Escenario no encontrado' });
  }
  return { deletedId: id };
}

module.exports = {
  getProfitabilityDashboard,
  simulate,
  saveScenario,
  duplicateScenario,
  deleteScenario,
};
