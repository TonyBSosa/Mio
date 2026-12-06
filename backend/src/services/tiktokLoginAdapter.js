// Adaptado del Login Kit validado en MIO-TikTok-POC; no importa ni modifica la POC.
const { randomBytes, createHash } = require('node:crypto');

// Mantiene códigos y tokens fuera del frontend y del almacén de reservas.
// No renueva sesiones automáticamente: un acceso posterior vuelve a autenticar.
class TikTokLogin {
  constructor({ clientKey, clientSecret, developer, redirectUri, scopes = ['user.info.basic', 'user.info.profile'], profileFields = false, fetcher = fetch, now = Date.now }) {
    const uri = new URL(redirectUri);
    if (!clientKey || !clientSecret || !developer || uri.protocol !== 'https:' || uri.search || uri.hash || uri.username || uri.password) throw new Error('Configura credenciales de aplicación y redirect HTTPS estático.');
    if (!Array.isArray(scopes) || !scopes.includes('user.info.basic') || scopes.some(s => !['user.info.basic', 'user.info.profile'].includes(s))) throw new Error('Permisos Login Kit inválidos');
    Object.assign(this, { clientKey, clientSecret, developer, redirectUri, scopes, profileFields, fetcher, now }); this.pending = new Map();
  }
  begin() {
    for (const [key, p] of this.pending) if (p.expires <= this.now()) this.pending.delete(key);
    if (this.pending.size >= 100) throw new Error('Demasiadas autenticaciones pendientes.');
    const state = randomBytes(32).toString('base64url'), browser = randomBytes(32).toString('base64url');
    this.pending.set(state, { browserHash: createHash('sha256').update(browser).digest('hex'), expires: this.now() + 300000 });
    const url = new URL('https://www.tiktok.com/v2/auth/authorize/');
    url.search = new URLSearchParams({ client_key: this.clientKey, response_type: 'code', scope: this.scopes.join(','), redirect_uri: this.redirectUri, state }).toString();
    return { url: url.href, browser };
  }
  async finish({ state, browser, code, error }) {
    const pending = typeof state === 'string' && this.pending.get(state);
    // Consumir incluso ante error: el callback nunca es reutilizable.
    if (typeof state === 'string') this.pending.delete(state);
    if (!pending || pending.expires <= this.now() || typeof browser !== 'string' ||
        pending.browserHash !== createHash('sha256').update(browser).digest('hex')) throw new Error('Autorización expirada o state inválido.');
    if (error || typeof code !== 'string' || !code || code.length > 2000) throw new Error('TikTok no autorizó el acceso.');
    const response = await this.fetcher('https://open.tiktokapis.com/v2/oauth/token/', {
      method: 'POST', signal: AbortSignal.timeout(15000), redirect: 'error',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_key: this.clientKey, client_secret: this.clientSecret, code, grant_type: 'authorization_code', redirect_uri: this.redirectUri })
    });
    const token = await response.json();
    const scopes = new Set(typeof token.scope === 'string' ? token.scope.split(',') : []);
    if (!response.ok || token.error || typeof token.access_token !== 'string' || !token.access_token || typeof token.open_id !== 'string' || !token.open_id ||
        this.scopes.some(s => !scopes.has(s))) throw new Error('TikTok no concedió los permisos requeridos.');
    const fields = ['open_id', 'union_id', ...(this.scopes.includes('user.info.profile') ? ['username'] : []), ...(this.profileFields ? ['display_name', 'avatar_url'] : [])];
    const info = await this.fetcher('https://open.tiktokapis.com/v2/user/info/?fields=' + fields.join(','), {
      headers: { Authorization: `Bearer ${token.access_token}` }, redirect: 'error', signal: AbortSignal.timeout(15000)
    });
    const payload = await info.json(), user = payload.data?.user;
    if (!info.ok || payload.error?.code !== 'ok' || !user || user.open_id !== token.open_id ||
        (this.scopes.includes('user.info.profile') && (typeof user.username !== 'string' || !/^[a-zA-Z0-9._]{1,24}$/.test(user.username)))) throw new Error('No se pudo verificar el perfil oficial.');
    const profile = {};
    if (this.profileFields) {
      if (typeof user.display_name !== 'string' || !user.display_name.trim() || user.display_name.trim().length > 200 || /[\x00-\x1f\x7f]/.test(user.display_name)) throw new Error('Perfil básico inválido');
      profile.displayName = user.display_name.trim();
      if (user.avatar_url) {
        const avatar = new URL(user.avatar_url);
        if (avatar.protocol !== 'https:' || avatar.username || avatar.password || avatar.href.length > 2048) throw new Error('Avatar inválido');
        profile.avatarUrl = avatar.href;
      }
    }
    return { clientKey: this.clientKey, developer: this.developer, openId: user.open_id, unionId: user.union_id || null,
      ...(this.scopes.includes('user.info.profile') ? { username: user.username } : {}), ...profile, provenance: 'tiktok-oauth' };
  }
}

module.exports = { TikTokLogin };
