const mongoose = require('mongoose');

const schema = new mongoose.Schema(
  {
    configKey: { type: String, required: true, unique: true, default: 'default', maxlength: 32 },
    telemetryBudgetMb: { type: Number, default: 35, min: 10, max: 200 },
    minuteRetentionDays: { type: Number, default: 3, min: 1, max: 7 },
    hourRetentionDays: { type: Number, default: 30, min: 7, max: 90 },
    dayRetentionDays: { type: Number, default: 365, min: 30, max: 730 },
    persistenceEnabled: { type: Boolean, default: true },
    lastPersistedAt: { type: Date, default: null },
    lastCleanupAt: { type: Date, default: null },
    lastCleanupDeletedCount: { type: Number, default: 0, min: 0 },
    droppedTelemetryCount: { type: Number, default: 0, min: 0 },
  },
  { collection: 'infra_retention_configs', timestamps: true, versionKey: false },
);

module.exports = mongoose.model('InfraRetentionConfig', schema);
