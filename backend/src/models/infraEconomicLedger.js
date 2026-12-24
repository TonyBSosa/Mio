const mongoose = require('mongoose');

// Registro append-only para conservar precios históricos, facturas manuales, créditos y gastos extraordinarios.
const schema = new mongoose.Schema(
  {
    entryType: {
      type: String,
      enum: ['manual_invoice', 'credit_grant', 'extraordinary_expense', 'price_snapshot', 'budget_snapshot'],
      required: true,
      immutable: true,
    },
    periodKey: { type: String, required: true, maxlength: 16, immutable: true }, // ej. 2026-12
    providerId: { type: String, default: 'general', maxlength: 64, immutable: true },
    label: { type: String, required: true, maxlength: 160, immutable: true },
    costClass: {
      type: String,
      enum: ['fixed_tech', 'variable_tech', 'extraordinary', 'non_tech_operating', 'credit'],
      default: 'fixed_tech',
      immutable: true,
    },
    amountOriginal: { type: Number, required: true, min: 0, immutable: true },
    currencyOriginal: { type: String, enum: ['USD', 'HNL'], default: 'USD', immutable: true },
    exchangeRateAtRecord: { type: Number, required: true, min: 1, immutable: true },
    amountUsdLocked: { type: Number, required: true, min: 0, immutable: true },
    amountHnlLocked: { type: Number, required: true, min: 0, immutable: true },
    sourceType: {
      type: String,
      enum: ['REAL', 'PROVEEDOR', 'CALCULADO', 'ESTIMADO', 'MANUAL'],
      default: 'MANUAL',
      immutable: true,
    },
    notes: { type: String, default: '', maxlength: 300, immutable: true },
    recordedAt: { type: Date, default: Date.now, immutable: true },
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, immutable: true },
  },
  { collection: 'infra_economic_ledger', versionKey: false },
);

schema.index({ periodKey: -1, recordedAt: -1 });
schema.plugin(require('./plugins/appendOnlyAudit'));

module.exports = mongoose.model('InfraEconomicLedger', schema);
