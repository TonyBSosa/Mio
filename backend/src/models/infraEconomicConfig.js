const mongoose = require('mongoose');

const lineItemSchema = new mongoose.Schema(
  {
    itemId: { type: String, required: true, maxlength: 64 },
    label: { type: String, required: true, maxlength: 120 },
    category: {
      type: String,
      enum: ['fixed_tech', 'variable_tech', 'extraordinary', 'non_tech_operating'],
      required: true,
    },
    subCategory: { type: String, default: 'general', maxlength: 64 },
    amountUsd: { type: Number, required: true, min: 0 },
    billingPeriod: { type: String, enum: ['monthly', 'annual', 'one_time'], default: 'monthly' },
    sourceType: {
      type: String,
      enum: ['REAL', 'PROVEEDOR', 'CALCULADO', 'ESTIMADO', 'MANUAL', 'NO_DISPONIBLE'],
      default: 'MANUAL',
    },
    notes: { type: String, default: '', maxlength: 300 },
  },
  { _id: false },
);

const schema = new mongoose.Schema(
  {
    configKey: { type: String, required: true, unique: true, default: 'default', maxlength: 32 },
    exchangeRateHnl: { type: Number, required: true, default: 27, min: 1, max: 500 },
    exchangeRateSource: { type: String, default: 'Configuración inicial administrativa (1 USD = 27 HNL)', maxlength: 180 },
    exchangeRateUpdatedAt: { type: Date, default: Date.now },
    monthlyBudgetUsd: { type: Number, default: 0, min: 0 },
    maxAuthorizedBudgetUsd: { type: Number, default: 50, min: 0 },
    contingencyReserveUsd: { type: Number, default: 0, min: 0 },
    applicableTaxesPercent: { type: Number, default: 0, min: 0, max: 100 },
    paymentFeesPercent: { type: Number, default: 0, min: 0, max: 100 },
    monthlyDiscountsUsd: { type: Number, default: 0, min: 0 },
    availableCreditsUsd: { type: Number, default: 0, min: 0 },
    creditsExpiresAt: { type: Date, default: null },
    billingPeriod: { type: String, enum: ['monthly', 'annual'], default: 'monthly' },
    uncertaintyFactorPercent: { type: Number, default: 25, min: 0, max: 200 },
    customCostItems: { type: [lineItemSchema], default: [] },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { collection: 'infra_economic_configs', timestamps: true, versionKey: false },
);

module.exports = mongoose.model('InfraEconomicConfig', schema);
