// Fixtures adicionales: no borra ni reactiva piezas reservadas de demostraciones anteriores.
const { load, childEnv, databaseConnection, local } = require('./config.cjs');
const fs = require('node:fs'), path = require('node:path');
(async () => {
  const config = load(), check = await databaseConnection(); await check.close();
  Object.assign(process.env, childEnv(config));
  if (!require('./cabina-demo.cjs').apply(config)) throw new Error('Ejecuta primero npm run dev:demo:live');
  const mongoose = require('../../backend/node_modules/mongoose');
  await mongoose.connect(config.MONGO_URI);
  try {
    const seller = await require('../../backend/src/models/users').findById('507f1f77bcf86cd799439101');
    if (!seller || seller.rol !== 'vendedor') throw new Error('Falta el vendedor ficticio sellerA');
    const Product = require('../../backend/src/models/productos'), Live = require('../../backend/src/models/lives');
    const inventory = require('../../backend/src/services/inventarioService');
    const pieces = [];
    for (const [base, price] of [['BLUSA-01', 350], ['VT002', 650]]) {
      let p = await Product.findOne({ vendedorId: seller._id, codigo: base });
      if (p && !(await inventory.consultar(p._id, seller._id)).disponible) p = null;
      if (!p) {
        const exists = await Product.exists({ vendedorId: seller._id, codigo: base });
        const code = exists ? `${base}-${Date.now().toString(36).toUpperCase()}` : base;
        p = await Product.create({ vendedorId: seller._id, nombre: `Pieza ficticia ${code}`, codigo: code, precio: price });
      }
      pieces.push(p);
    }
    let live = await Live.findOne({ vendedorId: seller._id, estado: 'activo' });
    if (!live) live = await Live.create({ vendedorId: seller._id, nombre: 'Demostración SIMULADA Cabina 7.4', estado: 'activo', fecha: new Date() });
    if(process.argv.includes('--academic') && /^Demostración SIMULADA Cabina/.test(live.nombre)){live.nombre='Demostración académica CONTROLADA 7.7';await live.save();}
    const cab = require('../../backend/src/live/cabinaService').createCabinaService();
    try {
      const ids = [...new Set([...(live.cabina.productosIds || []).map(String), ...pieces.map(p => p.id)])];
      await cab.configure(seller, live.id, { ...(process.argv.includes('--academic')?{providerMode:'controlled'}:{}), productosIds: ids, destacadoId: pieces[0].id, handle: 'demo.local', catalogo: 'completo', canales: 'chat_vitrina', captura: true });
    } finally { cab.close(); }
    const report = { source: process.argv.includes('--academic')?'TIKTOK_CONTROLLED':'SIMULATED', seller: 'sellerA', liveId: live.id, products: pieces.map(p => ({ code: p.codigo, price: p.precio })), reservationsDeleted: 0 };
    fs.writeFileSync(path.join(local, 'cabina-demo-data.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify({ ...report, liveId: '(ver archivo privado .local/cabina-demo-data.json)' }));
  } finally { await mongoose.disconnect(); }
})().catch(e => { console.error(e.message); process.exitCode = 1; });
