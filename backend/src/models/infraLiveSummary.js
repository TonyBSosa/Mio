const mongoose = require('mongoose');

const schema = new mongoose.Schema(
  {
    correlationId: { type: String, required: true, unique: true, maxlength: 80 },
    liveId: { type: String, default: '', maxlength: 64 },
    providerMode: { type: String, default: 'simulated', maxlength: 32 },
    startedAt: { type: Date, required: true },
    endedAt: { type: Date, default: null },
    durationSec: { type: Number, default: 0, min: 0 },
    commentsReceived: { type: Number, default: 0, min: 0 },
    commentsProcessed: { type: Number, default: 0, min: 0 },
    eventsRejected: { type: Number, default: 0, min: 0 },
    reservationsConfirmed: { type: Number, default: 0, min: 0 },
    reconnects: { type: Number, default: 0, min: 0 },
    errors: { type: Number, default: 0, min: 0 },
    avgProcessingMs: { type: Number, default: null },
    estimatedTransferBytes: { type: Number, default: 0, min: 0 },
    endReason: { type: String, default: '', maxlength: 120 },
    endCategory: { type: String, enum: ['normal', 'interrupted_restart', 'provider_error', 'active'], default: 'normal' },
    expiresAt: { type: Date, required: true },
  },
  { collection: 'infra_live_summaries', versionKey: false, suppressReservedKeysWarning: true },
);

schema.index({ startedAt: -1 });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('InfraLiveSummary', schema);
