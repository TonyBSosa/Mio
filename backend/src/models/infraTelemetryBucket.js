const mongoose = require('mongoose');

const minMaxSumSchema = new mongoose.Schema(
  {
    min: { type: Number, default: null },
    max: { type: Number, default: null },
    sum: { type: Number, default: 0 },
  },
  { _id: false },
);

const schema = new mongoose.Schema(
  {
    granularity: { type: String, enum: ['minute', 'hour', 'day'], required: true },
    bucketStart: { type: Date, required: true },
    instanceId: { type: String, required: true, maxlength: 64 },
    expiresAt: { type: Date, required: true },
    sampleCount: { type: Number, default: 0, min: 0 },
    interruptedGap: { type: Boolean, default: false },
    cpuPercent: { type: minMaxSumSchema, default: () => ({}) },
    rssMb: { type: minMaxSumSchema, default: () => ({}) },
    heapMb: { type: minMaxSumSchema, default: () => ({}) },
    elDelayMs: { type: minMaxSumSchema, default: () => ({}) },
    httpRequests: { type: Number, default: 0, min: 0 },
    httpErrors: { type: Number, default: 0, min: 0 },
    httpLatencySumMs: { type: Number, default: 0, min: 0 },
    httpLatencyMaxMs: { type: Number, default: 0, min: 0 },
    socketActiveMax: { type: Number, default: 0, min: 0 },
    mongoOps: { type: Number, default: 0, min: 0 },
    liveActiveMax: { type: Number, default: 0, min: 0 },
    liveComments: { type: Number, default: 0, min: 0 },
    liveDiscarded: { type: Number, default: 0, min: 0 },
    liveReservations: { type: Number, default: 0, min: 0 },
    transferBytesOut: { type: Number, default: 0, min: 0 },
  },
  { collection: 'infra_telemetry_buckets', versionKey: false },
);

schema.index({ granularity: 1, bucketStart: 1, instanceId: 1 }, { unique: true });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('InfraTelemetryBucket', schema);
