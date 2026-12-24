const service = require('../services/authService');
const errorSeguro = (res, error, mensaje, estados = [400]) => {
  if (error.code === 11000) return res.status(409).json({ mensaje: 'No se pudo completar el registro con esos datos.' });
  if (estados.includes(error.status)) return res.status(error.status).json({ mensaje: error.mensaje });
  return res.status(503).json({ mensaje });
};
const registrar = async (req, res) => {
  try {
    const resultado = await service.registrar(req.body);
    res.set('Cache-Control', 'no-store');
    return res.status(201).json(resultado);
  } catch (error) { return errorSeguro(res, error, 'No se pudo procesar el registro.', [400, 403, 409]); }
};
const login = async (req, res) => {
  try {
    const resultado = await service.login(req.body);
    if (resultado.verificationRequired) res.set('Cache-Control', 'no-store');
    return res.json(resultado);
  } catch (error) {
    if (error.status === 401) return res.status(401).json({ mensaje: 'Credenciales invalidas' });
    return res.status(503).json({ mensaje: 'No se pudo iniciar sesion.' });
  }
};
const guardarTelefono = async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try { res.json(await service.guardarTelefono(req.body, req.usuario)); }
  catch (e) { errorSeguro(res, e, 'No se pudo guardar el teléfono.', [400,403,404]); }
};
const obtenerPerfil = async (req, res) => res.json(req.usuario);
const logout = async (req, res) => {
  try {
    await service.logout(req.sesionId, req.usuario._id);
    return res.json({ mensaje: 'Sesion cerrada' });
  } catch { return res.status(503).json({ mensaje: 'No se pudo cerrar la sesion.' }); }
};
const refresh = async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    const { renovarToken } = require('../services/sessionService');
    const resultado = await renovarToken(req.usuario, req.sesionId);
    if (!resultado) return res.status(401).json({ mensaje: 'Sesion invalida o vencida' });
    return res.json(resultado);
  } catch {
    return res.status(503).json({ mensaje: 'No se pudo renovar la sesion.' });
  }
};
const solicitarRecuperacion = async (req, res) => {
  service.solicitarRecuperacion(req.body);
  return res.json({ mensaje: 'Si la cuenta existe, recibiras un enlace de recuperacion.' });
};
const restablecerPassword = async (req, res) => {
  try { return res.json(await service.restablecerPassword(req.body)); }
  catch (error) { return errorSeguro(res, error, 'No se pudo restablecer la contraseña. Solicita otro enlace.'); }
};
module.exports = { guardarTelefono, registrar, login, obtenerPerfil, logout, refresh, solicitarRecuperacion, restablecerPassword };
