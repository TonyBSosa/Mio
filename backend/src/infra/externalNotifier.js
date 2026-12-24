// Adaptador externo de notificaciones (Brevo) DESHABILITADO por defecto.
// Nunca envía correos reales ni consume cuotas externas sin habilitación explícita y configuración en producción.
class ExternalNotifier {
  constructor() {
    this.prefs = {
      externalEnabled: false, // Siempre apagado por defecto
      notifySeverities: ['critical'],
      maxDailyEmails: 5,
      cooldownMinutes: 60,
    };
    this.dailyCount = 0;
    this.lastDayKey = new Date().toISOString().slice(0, 10);
    this.lastSentByRule = new Map();
    this.history = [];
    this.mockTransport = null;
  }

  setPreferences(patch = {}) {
    if (typeof patch.externalEnabled === 'boolean') {
      // Protección: en entorno de desarrollo/test nunca activar envíos reales a Brevo
      this.prefs.externalEnabled = process.env.NODE_ENV === 'production' ? patch.externalEnabled : false;
    }
    if (Array.isArray(patch.notifySeverities)) {
      const allowed = new Set(['info', 'warning', 'high', 'critical']);
      const filtered = patch.notifySeverities.filter((s) => allowed.has(s));
      if (filtered.length) this.prefs.notifySeverities = filtered;
    }
    if (Number.isFinite(Number(patch.maxDailyEmails))) {
      this.prefs.maxDailyEmails = Math.min(20, Math.max(1, Number(patch.maxDailyEmails)));
    }
    if (Number.isFinite(Number(patch.cooldownMinutes))) {
      this.prefs.cooldownMinutes = Math.min(1440, Math.max(5, Number(patch.cooldownMinutes)));
    }
    return { ...this.prefs };
  }

  setMockTransport(fn) {
    this.mockTransport = typeof fn === 'function' ? fn : null;
  }

  resetDailyIfNeeded(now = new Date()) {
    const key = now.toISOString().slice(0, 10);
    if (key !== this.lastDayKey) {
      this.lastDayKey = key;
      this.dailyCount = 0;
    }
  }

  async dispatch(incident, { dryRun = false } = {}) {
    const now = new Date();
    this.resetDailyIfNeeded(now);

    if (!this.prefs.notifySeverities.includes(incident.severity)) {
      return { sent: false, reason: 'severity_filtered' };
    }
    if (this.dailyCount >= this.prefs.maxDailyEmails) {
      return { sent: false, reason: 'daily_cap_reached' };
    }
    const lastSent = this.lastSentByRule.get(incident.ruleId) || 0;
    if (now.getTime() - lastSent < this.prefs.cooldownMinutes * 60000) {
      return { sent: false, reason: 'cooldown_active' };
    }

    const payload = {
      channel: 'brevo_adapter',
      subject: `[MIO ${incident.severity.toUpperCase()}] ${incident.title}`,
      ruleId: incident.ruleId,
      incidentId: incident.id,
      timestamp: now.toISOString(),
    };

    if (dryRun || this.mockTransport) {
      if (this.mockTransport) await this.mockTransport(payload);
      this.dailyCount += 1;
      this.lastSentByRule.set(incident.ruleId, now.getTime());
      this.history.unshift({ ...payload, mode: 'mock_simulated' });
      if (this.history.length > 30) this.history.length = 30;
      return { sent: true, mode: 'mock_simulated', payload };
    }

    if (!this.prefs.externalEnabled) {
      return { sent: false, reason: 'adapter_disabled_by_default' };
    }

    // No se envían correos reales sin integración explícitamente autorizada.
    return { sent: false, reason: 'real_dispatch_blocked_in_sandbox' };
  }

  snapshot() {
    this.resetDailyIfNeeded();
    return {
      preferences: { ...this.prefs },
      dailySentCount: this.dailyCount,
      recentDispatches: this.history.slice(0, 10),
      alternativesNote: 'Alternativas futuras sin costo: notificaciones Web Push PWA y monitores externos gratuitos (UptimeRobot/BetterStack) para caídas del proceso.',
    };
  }
}

module.exports = { ExternalNotifier };
