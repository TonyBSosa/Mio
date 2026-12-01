const Live = require('../models/lives');
const { experimentalFlags } = require('../config/experimentalFlags');
const isolated = require('../services/reservasPruebaPolicy').esEntornoPruebasAislado;
const fail = () => Object.assign(new Error('Este producto no admite solicitudes desde la vitrina durante el LIVE'), { status: 409 });
const enabled = () => experimentalFlags().LIVE_CATALOG_POLICY_ENABLED && isolated();
async function current(vendedorId, session) {
  if (!enabled()) return null;
  return await Live.findOne({ vendedorId, estado: 'activo' }).session(session || null).lean() ||
    await Live.findOne({ vendedorId, estado: 'pausado' }).sort({ updatedAt: -1 }).session(session || null).lean();
}
function visible(c, id) {
  return c.catalogo !== 'oculto' && c.productosIds?.some(p => String(p) === String(id)) &&
    (c.catalogo !== 'progresivo' || c.publicadosIds?.some(p => String(p) === String(id)));
}
async function assertVitrina(product, session) {
  const live = await current(product.vendedorId, session);
  if (!live?.cabina) return;
  const c = live.cabina, id = String(product._id);
  if (c.canales === 'chat' || !visible(c, id)) throw fail();
  if (session) await Live.updateOne({ _id: live._id, vendedorId: product.vendedorId, estado: live.estado },
    { $inc: { 'cabina.revision': 1 } }, { session });
}
module.exports = { assertVitrina, current, visible, enabled };
