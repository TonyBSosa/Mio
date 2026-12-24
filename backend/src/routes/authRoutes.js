const express = require("express");

const { createHash } = require('node:crypto');
const {
  logout, refresh, solicitarRecuperacion, restablecerPassword,
  registrar,
  login,
  obtenerPerfil
} = require("../controllers/authController");
const protegerRuta = require("../middlewares/authMiddleware");

const router = express.Router();
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const limite = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false, message: { mensaje: 'Demasiados intentos. Espera 15 minutos.' } });
const limiteLoginRed = rateLimit({ windowMs: 15 * 60 * 1000, limit: 100, standardHeaders: 'draft-8', legacyHeaders: false, message: { mensaje: 'Demasiados intentos desde esta red. Espera 15 minutos.' } });
const limiteLoginCuenta = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const hash = createHash('sha256').update(email).digest('hex').slice(0, 16);
    return `${ipKeyGenerator(req.ip)}:${hash}`;
  },
  message: { mensaje: 'Demasiados intentos. Espera 15 minutos.' },
});
const limiteRefresh = rateLimit({ windowMs: 15 * 60 * 1000, limit: 60, standardHeaders: 'draft-8', legacyHeaders: false, message: { mensaje: 'Espera antes de renovar la sesion.' } });
router.use('/register', limite);
router.use('/login', limiteLoginRed, limiteLoginCuenta);
const limiteRecuperacion = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10,
  standardHeaders: 'draft-8', legacyHeaders: false,
  message: { mensaje: 'Demasiadas solicitudes. Espera 15 minutos e intenta de nuevo.' } });
const limiteReset = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20,
  standardHeaders: 'draft-8', legacyHeaders: false,
  message: { mensaje: 'Demasiados intentos. Espera 15 minutos e intenta de nuevo.' } });
router.use(['/forgot-password', '/reset-password'], (req, res, next) => {
  res.set('Cache-Control', 'no-store'); res.set('Referrer-Policy', 'no-referrer'); next();
});
router.use('/forgot-password', limiteRecuperacion);
router.use('/reset-password', limiteReset);

router.post('/logout', protegerRuta, logout);
router.post('/refresh', limiteRefresh, protegerRuta, refresh);
router.post('/forgot-password', solicitarRecuperacion);
router.post('/reset-password', restablecerPassword);
router.post("/register", registrar);
router.post("/login", login);
router.get("/me", protegerRuta, obtenerPerfil);
router.patch('/me/telefono', protegerRuta, require('../middlewares/verificacionMiddleware').sensible, require('../controllers/authController').guardarTelefono);
router.get('/role-policy', (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ enabled: require('../config/accountPolicy').roleSwitchingEnabled() });
});
router.post('/role', limite, protegerRuta, async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try { res.json(await require('../services/accountService').switchRole(req.usuario, req.sesionId, req.body)); }
  catch (e) { res.status([400,401,403,409].includes(e.status) ? e.status : 503).json({ mensaje: e.mensaje || 'No se pudo cambiar el rol' }); }
});

const verificacion = require('../controllers/verificacionController');
const { identidad } = require('../middlewares/verificacionMiddleware');
const limiteVerificacion = rateLimit({ windowMs: 15 * 60000, limit: 10,
  standardHeaders: 'draft-8', legacyHeaders: false, message: { mensaje: 'Espera unos minutos antes de volver a intentarlo.' } });
router.use('/email-verification', (req, res, next) => {
  res.set('Cache-Control', 'no-store'); res.set('Referrer-Policy', 'no-referrer'); next();
}, limiteVerificacion);
router.get('/email-verification/status', identidad, verificacion.estado);
router.post('/email-verification/resend', identidad, verificacion.reenviar);
router.post('/email-verification/link-status', verificacion.enlace);
router.post('/email-verification/confirm', verificacion.confirmar);
module.exports = router;
