const TERMINOS_VERSION_ACTUAL = '2026-11-28-borrador';
const PRIVACIDAD_VERSION_ACTUAL = '2026-11-28-borrador';
const PATRON_VERSION = /^[a-z0-9][a-z0-9._-]{0,47}$/i;

const normalizarVersion = (valor, respaldo) => {
  if (typeof valor !== 'string') return respaldo;
  const limpia = valor.trim();
  return PATRON_VERSION.test(limpia) ? limpia : respaldo;
};

const construirAceptacionLegal = (datos = {}, ahora = new Date()) => {
  if (datos.terminosAceptados === undefined) return undefined;
  if (datos.terminosAceptados !== true) {
    const mensaje = 'Debes aceptar los términos y condiciones y la política de privacidad para crear una cuenta.';
    throw Object.assign(new Error(mensaje), { status: 400, mensaje });
  }
  return {
    acceptedAt: ahora,
    termsVersion: normalizarVersion(datos.terminosVersion, TERMINOS_VERSION_ACTUAL),
    privacyVersion: normalizarVersion(datos.privacidadVersion, PRIVACIDAD_VERSION_ACTUAL),
  };
};

module.exports = {
  TERMINOS_VERSION_ACTUAL,
  PRIVACIDAD_VERSION_ACTUAL,
  normalizarVersion,
  construirAceptacionLegal,
};
