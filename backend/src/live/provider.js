const { EventEmitter } = require('node:events');
const { randomUUID } = require('node:crypto');
const fail = message => Object.assign(new Error(message), { status: 400 });
function normalize(raw) {
  if (!raw || !['comment', 'like', 'gift', 'follow', 'viewers', 'disconnect', 'reconnect', 'error', 'end'].includes(raw.type)) throw fail('Evento simulado inválido');
  if (raw.id !== undefined && (typeof raw.id !== 'string' || !/^[\w.-]{1,100}$/.test(raw.id))) throw fail('ID de evento inválido');
  const text = raw.content ?? raw.comment ?? '';
  if (typeof text !== 'string' || text.length > 500) throw fail('Comentario demasiado largo');
  const username = raw.username ?? 'comprador.demo';
  if (typeof username !== 'string' || !/^[a-zA-Z0-9_.]{1,80}$/.test(username)) throw fail('Usuario ficticio inválido');
  const value = raw.value ?? 1;
  if (!Number.isSafeInteger(value) || value < 0 || value > 1000000) throw fail('Contador inválido');
  // Identidad interna del proveedor: no tomar IDs de identidad desde el formulario.
  // Un futuro adaptador de confianza debe suministrar su namespace y sujeto estable.
  return { id: raw.id || randomUUID(), type: raw.type, content: text.trim(), username,
    sender: { platform: 'simulated', namespace: 'mio-dev-cabina', externalId: `fixture:${username}` },
    nickname: username, value, receivedAt: new Date().toISOString(), source: 'SIMULATED' };
}
// Contrato proveedor: start/stop/status/send + event. No temporizadores, red,
// credenciales ni dependencias de TikTok. La reconexión del proveedor es explícita.
class SimulatedProvider extends EventEmitter {
  constructor() { super(); this.state = 'disconnected'; this.retries = 0; }
  start() { this.state = 'connected'; return this.status(); }
  stop() { this.state = 'disconnected'; this.removeAllListeners(); }
  status() { return { provider: 'simulated', state: this.state, retries: this.retries }; }
  send(raw) {
    const event = normalize(raw);
    if (event.type === 'reconnect') {
      if (this.retries >= 3) throw fail('Límite de 3 reconexiones; desconecta para iniciar otro ensayo');
      this.retries++; this.state = 'connected';
    } else if (['disconnect', 'error', 'end'].includes(event.type)) this.state = event.type === 'error' ? 'error' : 'disconnected';
    else if (this.state !== 'connected') throw fail('Proveedor desconectado');
    this.emit('event', event); return event;
  }
}
module.exports = { SimulatedProvider, normalize };
