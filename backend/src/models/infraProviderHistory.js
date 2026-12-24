const mongoose = require('mongoose');

const schema = new mongoose.Schema(
  {
    providerId: { type: String, required: true, maxlength: 64, immutable: true },
    changedAt: { type: Date, required: true, default: Date.now, immutable: true },
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', immutable: true },
    previousPlan: { type: String, maxlength: 100, immutable: true },
    newPlan: { type: String, maxlength: 100, immutable: true },
    previousMonthlyPrice: { type: Number, immutable: true },
    newMonthlyPrice: { type: Number, immutable: true },
    currency: { type: String, enum: ['USD', 'HNL'], default: 'USD', immutable: true },
    reason: { type: String, required: true, maxlength: 300, immutable: true },
  },
  { collection: 'infra_provider_history', versionKey: false },
);

schema.index({ providerId: 1, changedAt: -1 });
schema.plugin(require('./plugins/appendOnlyAudit'));

module.exports = mongoose.model('InfraProviderHistory', schema);
