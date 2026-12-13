// Defensa HTTP sin dependencias ni políticas de recursos que rompan OAuth o DEV.
module.exports = function securityHeaders(req, res, next) {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "frame-ancestors 'none'; object-src 'none'; base-uri 'self'",
  });
  // Respuestas dinámicas, incluidos errores de autenticación: nunca almacenar datos de sesión.
  if (req.path.startsWith('/api/')) res.set('Cache-Control', 'no-store');
  // Sólo HTTPS reconocido por Express según la configuración explícita del proxy.
  if (req.secure) res.set('Strict-Transport-Security', 'max-age=31536000');
  next();
};
