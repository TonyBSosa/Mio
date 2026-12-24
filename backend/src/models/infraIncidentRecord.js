const mongoose = require('mongoose');

const schema = new mongoose.Schema(
  {
    incidentId: { type: String, required: true, unique: true, maxlength: 32 },
    ruleId: { type: String, required: true, maxlength: 64 },
    category: { type: String, enum: ['infrastructure', 'live', 'providers', 'economics'], required: true },
    severity: { type: String, enum: ['info', 'warning', 'high', 'critical'], required: true },
    title: { type: String, required: true, maxlength: 160 },
    startedAt: { type: Date, required: true },
    lastDetectedAt: { type: Date, required: true },
    triggerMetric: { type: String, required: true, maxlength: 80 },
    observedValue: { type: Number, default: null },
    threshold: { type: Number, default: null },
    unit: { type: String, default: '', maxlength: 32 },
    affectedContext: { type: String, default: 'global', maxlength: 80 },
    state: { type: String, enum: ['open', 'acknowledged', 'investigating', 'resolved'], default: 'open' },
    repeatCount: { type: Number, default: 1, min: 1 },
    recommendation: { type: String, default: '', maxlength: 300 },
    instanceId: { type: String, default: 'local', maxlength: 64 },
    resolvedAt: { type: Date, default: null },
    resolutionType: { type: String, enum: ['auto_recovered', 'manual', null], default: null },
    expiresAt: { type: Date, required: true },
  },
  { collection: 'infra_incidents', timestamps: true, versionKey: false },
);

schema.index({ state: 1, lastDetectedAt: -1 });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('InfraIncidentRecord', schema);
