const mongoose = require('mongoose');

// Escenarios guardados de rentabilidad y monetización (solo simulación administrativa; sin impacto en cuentas reales).
const schema = new mongoose.Schema(
  {
    name: { type: String, required: true, maxlength: 120 },
    notes: { type: String, default: '', maxlength: 400 },
    params: { type: mongoose.Schema.Types.Mixed, required: true },
    resultSummary: {
      mrrUsd: { type: Number, default: 0 },
      totalCostUsd: { type: Number, default: 0 },
      operatingResultUsd: { type: Number, default: 0 },
      breakEvenPayingSellers: { type: Number, default: null },
      exchangeRateUsed: { type: Number, default: 27 },
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { collection: 'infra_profitability_scenarios', timestamps: true, versionKey: false },
);

schema.index({ createdAt: -1 });

module.exports = mongoose.model('InfraProfitabilityScenario', schema);
