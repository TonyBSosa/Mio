const config = require('./config');

class ServiceCollectors {
  constructor() {
    this.reset();
  }

  recordStorageUpload({ bytes = 0 } = {}) {
    if (!config.isEnabled()) return;
    this.storage.uploads++;
    this.storage.filesNet++;
    if (Number.isFinite(bytes) && bytes > 0) {
      this.storage.bytesUploaded += bytes;
      this.storage.knownBytesNet += bytes;
    }
    this.storage.updatedAt = new Date().toISOString();
  }

  recordStorageDelete({ bytes = 0 } = {}) {
    if (!config.isEnabled()) return;
    this.storage.deletes++;
    this.storage.filesNet = Math.max(0, this.storage.filesNet - 1);
    if (Number.isFinite(bytes) && bytes > 0) {
      this.storage.knownBytesNet = Math.max(0, this.storage.knownBytesNet - bytes);
    }
    this.storage.updatedAt = new Date().toISOString();
  }

  recordStorageSignedUrl() {
    if (!config.isEnabled()) return;
    this.storage.signedUrlsGenerated++;
    this.storage.updatedAt = new Date().toISOString();
  }

  _rollEmailPeriod(now = new Date()) {
    const dayKey = now.toISOString().slice(0, 10);
    const monthKey = now.toISOString().slice(0, 7);
    if (this.email.dayKey !== dayKey) {
      this.email.dayKey = dayKey;
      this.email.dailyObserved = 0;
    }
    if (this.email.monthKey !== monthKey) {
      this.email.monthKey = monthKey;
      this.email.monthlyObserved = 0;
    }
  }

  recordEmailAttempt({ purpose = 'otros', status = 'accepted', retries = 0 } = {}) {
    if (!config.isEnabled()) return;
    this._rollEmailPeriod();
    this.email.requestsTotal++;
    this.email.dailyObserved++;
    this.email.monthlyObserved++;
    this.email.retries += Math.max(0, retries);
    if (status === 'accepted') this.email.accepted++;
    else if (status === 'failed') this.email.failed++;
    const key = ['registro', 'verificacion', 'recuperacion', 'notificaciones'].includes(purpose) ? purpose : 'otros';
    this.email.byPurpose[key]++;
    this.email.updatedAt = new Date().toISOString();
  }

  recordTikTokOAuth({ success = true, errorCode = null } = {}) {
    if (!config.isEnabled()) return;
    if (success) this.tiktok.oauthSuccess++;
    else {
      this.tiktok.oauthFailed++;
      if (errorCode && Object.keys(this.tiktok.normalizedErrors).length < 30) {
        this.tiktok.normalizedErrors[errorCode] = (this.tiktok.normalizedErrors[errorCode] || 0) + 1;
      }
    }
    this.tiktok.updatedAt = new Date().toISOString();
  }

  snapshot() {
    this._rollEmailPeriod();
    const avgBytes = this.storage.uploads > 0
      ? Math.round(this.storage.bytesUploaded / this.storage.uploads)
      : null;

    return {
      storage: {
        ...this.storage,
        avgBytesPerUpload: avgBytes,
        signedUrlNote: 'Una URL firmada generada no equivale a descarga ni transferencia real en Supabase.',
      },
      email: {
        ...this.email,
        deliveryNote: 'Aceptado por Brevo/SMTP no equivale a entrega confirmada en buzón.',
      },
      tiktok: {
        ...this.tiktok,
        requestedScopes: ['user.info.basic', 'user.info.profile'],
      },
    };
  }

  reset() {
    const now = new Date();
    this.storage = {
      uploads: 0,
      deletes: 0,
      filesNet: 0,
      bytesUploaded: 0,
      knownBytesNet: 0,
      signedUrlsGenerated: 0,
      updatedAt: null,
    };
    this.email = {
      dayKey: now.toISOString().slice(0, 10),
      monthKey: now.toISOString().slice(0, 7),
      requestsTotal: 0,
      accepted: 0,
      failed: 0,
      retries: 0,
      dailyObserved: 0,
      monthlyObserved: 0,
      byPurpose: { registro: 0, verificacion: 0, recuperacion: 0, notificaciones: 0, otros: 0 },
      updatedAt: null,
    };
    this.tiktok = {
      oauthSuccess: 0,
      oauthFailed: 0,
      normalizedErrors: {},
      updatedAt: null,
    };
  }
}

module.exports = { ServiceCollectors, serviceCollectors: new ServiceCollectors() };
