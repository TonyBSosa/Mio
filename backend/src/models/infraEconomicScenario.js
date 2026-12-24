const mongoose = require('mongoose');

const schema = new mongoose.Schema(
  {
    name: { type: String, required: true, maxlength: 120 },
    profile: { type: String, enum: ['low', 'normal', 'high', 'custom'], default: 'custom' },
    notes: { type: String, default: '', maxlength: 400 },
    params: {
      registeredSellers: { type: Number, required: true, min: 0, max: 100000 },
      activeSellersMonthly: { type: Number, required: true, min: 0, max: 100000 },
      simultaneousSellers: { type: Number, required: true, min: 0, max: 10000 },
      registeredBuyers: { type: Number, default: 0, min: 0, max: 1000000 },
      activeBuyersMonthly: { type: Number, default: 0, min: 0, max: 1000000 },
      simultaneousBuyers: { type: Number, default: 0, min: 0, max: 100000 },
      streamsPerSellerMonth: { type: Number, default: 8, min: 0, max: 1000 },
      hoursPerStream: { type: Number, default: 2, min: 0, max: 24 },
      activeDaysPerMonth: { type: Number, default: 20, min: 1, max: 31 },
      commentsPerMinute: { type: Number, default: 20, min: 0, max: 5000 },
      reservationsPerStream: { type: Number, default: 15, min: 0, max: 10000 },
      productsPerSeller: { type: Number, default: 50, min: 0, max: 10000 },
      imagesPerProduct: { type: Number, default: 2, min: 0, max: 20 },
      avgImageSizeKb: { type: Number, default: 180, min: 0, max: 10240 },
      receiptsPerMonth: { type: Number, default: 120, min: 0, max: 1000000 },
      emailsPerMonth: { type: Number, default: 150, min: 0, max: 5000000 },
      simultaneousTabsPerSeller: { type: Number, default: 1, min: 1, max: 20 },
      adminDashboardHoursMonth: { type: Number, default: 20, min: 0, max: 744 },
    },
    resultSnapshot: {
      estimatedMonthlyTotalUsd: { type: Number, default: 0 },
      estimatedMonthlyTotalHnl: { type: Number, default: 0 },
      firstBottleneckProvider: { type: String, default: 'Ninguno' },
      exceedsProvenCapacity: { type: Boolean, default: false },
      exchangeRateUsed: { type: Number, default: 27 },
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { collection: 'infra_economic_scenarios', timestamps: true, versionKey: false },
);

schema.index({ createdAt: -1 });

module.exports = mongoose.model('InfraEconomicScenario', schema);
