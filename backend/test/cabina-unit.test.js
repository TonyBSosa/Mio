const { test } = require('node:test');
const assert = require('node:assert/strict');
const { detect } = require('../src/live/intent');
const { SimulatedProvider, normalize } = require('../src/live/provider');
const products = ['BLUSA-01', 'VT002', 'HOG-001', 'P-ABC', 'PERSONAL_7'].map((codigo, i) => ({ codigo, _id: String(i) }));
test('Cabina: códigos MIO, tildes, espacios y reglas conservadoras', () => {
  for (const p of products) for (const verb of ['Mío', 'Quiero', 'Apartado', 'Reservar'])
    assert.deepEqual(detect(`  ${verb}   ${p.codigo.toLowerCase()} `, products), { tipo: 'clara', productoId: p._id });
  for (const text of ['¿Mío VT002?', 'Quiero VT002 cuanto cuesta', 'hay VT002']) assert.equal(detect(text, products).tipo, 'consulta');
  for (const text of ['No quiero VT002', 'nunca mio VT002', 'cancelo VT002']) assert.equal(detect(text, products).tipo, 'negacion');
  assert.equal(detect('VT002', products).tipo, 'ambigua');
  assert.equal(detect('VT002', products, { codigoSolo: true }).tipo, 'clara');
  assert.equal(detect('Me gusta VT002', products).tipo, 'general');
  assert.equal(detect('Mío VT002 y BLUSA-01', products).tipo, 'ambigua');
  assert.equal(detect('Quiero ZZ999', products).tipo, 'inexistente');
  assert.equal(detect('Mío', products, { destacadoId: '1' }).tipo, 'ambigua');
  assert.equal(detect('Mío', products, { destacadoId: '1', usarDestacado: true }).productoId, '1');
  assert.equal(detect('Mío VT002EXTRA', products).tipo, 'inexistente');
  assert.equal(detect('Quiero 2 VT002', products).tipo, 'ambigua');
});
test('Proveedor: normaliza content y limita reconexiones, errores y recursos', () => {
  assert.equal(normalize({ type: 'comment', content: ' Mío VT002 ' }).content, 'Mío VT002');
  assert.equal(normalize({ type: 'comment', comment: 'alternativo' }).content, 'alternativo');
  assert.throws(() => normalize({ type: 'bad' }));
  assert.throws(() => normalize({ type: 'comment', content: {} }));
  assert.throws(() => normalize({ type: 'like', value: -1 }));
  const p = new SimulatedProvider(); let received = 0; p.on('event', () => received++);
  assert.throws(() => p.send({ type: 'comment' })); p.start();
  p.send({ type: 'comment' }); p.send({ type: 'disconnect' });
  assert.throws(() => p.send({ type: 'comment' }));
  for (let i = 0; i < 3; i++) p.send({ type: 'reconnect' });
  assert.throws(() => p.send({ type: 'reconnect' }));
  assert.equal(received, 5); p.stop(); assert.equal(p.listenerCount('event'), 0);
});
