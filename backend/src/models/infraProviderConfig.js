const mongoose = require('mongoose');

const resourceSchema = new mongoose.Schema(
  {
    resourceId: { type: String, required: true, maxlength: 64 },
    name: { type: String, required: true, maxlength: 100 },
    unit: { type: String, required: true, maxlength: 32 },
    quotaType: {
      type: String,
      enum: ['daily', 'monthly', 'cumulative', 'concurrent', 'rate_per_sec', 'per_instance', 'per_account', 'shared_project'],
      default: 'monthly',
    },
    includedAmount: { type: Number, default: null, min: 0 },
    unlimited: { type: Boolean, default: false },
    periodStartDay: { type: Number, default: 1, min: 1, max: 31 },
    resetTimezone: { type: String, default: 'UTC', maxlength: 64 },
    overageUnitPrice: { type: Number, default: null, min: 0 },
    overageBehavior: { type: String, enum: ['hard_block', 'overage_billing', 'throttled', 'unknown'], default: 'unknown' },
    hasPromoCredits: { type: Boolean, default: false },
    promoCreditsAmount: { type: Number, default: 0, min: 0 },
    promoCreditsExpiresAt: { type: Date, default: null },
    thresholds: {
      attention: { type: Number, default: 60, min: 1, max: 100 },
      warning: { type: Number, default: 80, min: 1, max: 100 },
      critical: { type: Number, default: 90, min: 1, max: 100 },
      exhausted: { type: Number, default: 100, min: 1, max: 200 },
    },
    manualConsumed: { type: Number, default: null, min: 0 },
    manualUpdatedAt: { type: Date, default: null },
    notes: { type: String, default: '', maxlength: 300 },
  },
  { _id: false },
);

const schema = new mongoose.Schema(
  {
    providerId: { type: String, required: true, unique: true, maxlength: 64 },
    name: { type: String, required: true, maxlength: 100 },
    category: {
      type: String,
      enum: ['hosting', 'processing', 'database', 'storage', 'auth', 'live_capture', 'email', 'ci_cd', 'monitoring', 'other'],
      required: true,
    },
    roleInMio: { type: String, required: true, maxlength: 240 },
    environment: { type: String, enum: ['all', 'production', 'staging', 'development'], default: 'all' },
    isContractedActive: { type: Boolean, default: true },
    planName: { type: String, required: true, maxlength: 100 },
    planVerificationStatus: { type: String, enum: ['verified', 'reference_only', 'unverified'], default: 'reference_only' },
    priceType: { type: String, enum: ['public_reference', 'confirmed_contract'], default: 'public_reference' },
    monthlyPrice: { type: Number, default: null, min: 0 },
    annualPrice: { type: Number, default: null, min: 0 },
    currency: { type: String, enum: ['USD', 'HNL'], default: 'USD' },
    billingPeriod: { type: String, enum: ['monthly', 'annual', 'free', 'pay_as_you_go', 'unknown'], default: 'free' },
    renewalDate: { type: Date, default: null },
    lastVerifiedAt: { type: Date, default: null },
    officialPanelUrl: { type: String, default: '', maxlength: 300 },
    officialPricingUrl: { type: String, default: '', maxlength: 300 },
    measurementMethod: { type: String, default: 'manual', maxlength: 120 },
    criticalDependency: { type: Boolean, default: false },
    interruptionImpact: { type: String, default: '', maxlength: 300 },
    alternatives: [{ type: String, maxlength: 80 }],
    adminNotes: { type: String, default: '', maxlength: 500 },
    manualApprovalStatus: { type: String, default: '', maxlength: 120 },
    resources: [resourceSchema],
  },
  { collection: 'infra_provider_configs', timestamps: true, versionKey: false },
);

module.exports = mongoose.model('InfraProviderConfig', schema);
