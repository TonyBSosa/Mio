const express = require("express");

const {
  obtenerCatalogo
} = require("../controllers/catalogoPublicoController");

const router = express.Router();
router.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
router.get('/:vendedorId/qr', async (req, res) => {
  try {
    await require('../services/catalogoPublicoService').obtenerCatalogo(req.params.vendedorId);
    const base = new URL(process.env.APP_URL);
    if (base.protocol !== 'https:' && !(process.env.NODE_ENV === 'test' && base.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(base.hostname))) throw new Error('Origen no configurado');
    const url = new URL(`/catalogo/${req.params.vendedorId}`, base.origin).href;
    res.set('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'");
    res.type('image/svg+xml').send(await require('qrcode').toString(url, { type: 'svg', errorCorrectionLevel: 'M' }));
  } catch (e) { res.status(e.status || 503).json({ mensaje: 'QR no disponible' }); }
});

router.get("/:vendedorId", obtenerCatalogo);

module.exports = router;
