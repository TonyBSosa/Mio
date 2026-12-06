const jwt = require('jsonwebtoken');
const User = require('../models/users');
const Sesion = require('../models/sesion');
const Recuperacion = require('../models/recuperacion');
const recuperacionService = require('../services/recuperacionService');
const politica = require('../services/passwordPolicy');
const credenciales = require('../services/credentialService');
const verificacion = require('../services/verificacionService');
const { pendienteNueva } = require('../config/verificacionConfig');
const { validoEmail } = require('../config/correoConfig');
const { construirAceptacionLegal } = require('../config/legalConfig');
const bcrypt = require('bcryptjs');
const hashFicticio = bcrypt.hashSync('solo-comparacion-ficticia', 12);
const fallo = (status, mensaje) => Object.assign(new Error(mensaje), { status, mensaje });
const credencialesInvalidas = () => { throw fallo(401, 'Credenciales invalidas'); };
const { generarToken } = require('./sessionService');
const respuestaPendiente = usuario => {
  const verificationToken = jwt.sign({ id: String(usuario._id), cv: credenciales.version(usuario), scope: 'email-verification' },
    process.env.JWT_SECRET, { algorithm: 'HS256', expiresIn: '30m' });
  return { verificationRequired: true, verificationToken, mensaje: 'Revisa tu correo para verificar tu cuenta.' };
};
const registrar = async datos => {
  const { nombre, email, password, rol = 'vendedor' } = datos || {};
  const nombreLimpio = typeof nombre === 'string' ? nombre.trim() : '';
  const emailNormalizado = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!nombreLimpio || !validoEmail(emailNormalizado) || !['vendedor', 'cliente'].includes(rol)) {
    throw fallo(400, 'Nombre, correo y rol de registro validos son obligatorios.');
  }
  if (!require('../config/renderBetaConfig').accountAllowed({email:emailNormalizado,rol}))
    throw fallo(403, 'Registro restringido a participantes autorizados.');
  const aceptacionLegal = construirAceptacionLegal(datos);
  politica.validarPassword(password);
  if (await User.findOne({ email: emailNormalizado })) {
    throw fallo(409, 'No se pudo completar el registro con esos datos.');
  }
  const usuario = await User.create({ nombre: nombreLimpio, email: emailNormalizado,
    password: await politica.hashPassword(password), rol, credentialVersion: credenciales.nuevaVersion(),
    ...(aceptacionLegal ? { legalAcceptance: aceptacionLegal } : {}), ...verificacion.inicial() });
  verificacion.encolar(usuario.email);
  return respuestaPendiente(usuario);
};
const login = async datos => {
  const { email, password } = datos || {};
  const emailNormalizado = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!emailNormalizado || typeof password !== 'string' || !password || Buffer.byteLength(password) > 4096) {
    return credencialesInvalidas();
  }
  let usuario = await User.findOne({ email: emailNormalizado }).select('+password');
  if (usuario?.adminRestriction?.tipo === 'suspendido' && +usuario.adminRestriction.hasta <= Date.now()) {
    await require('./adminAccountService').expireIfNeeded(usuario);
    usuario = await User.findOne({ email: emailNormalizado }).select('+password');
  }
  const correcto = await politica.verificarPassword(password, usuario?.password || hashFicticio);
  if (!correcto || usuario?.authenticationMode === 'external' || !credenciales.vigente(usuario) ||
      !require('../config/renderBetaConfig').accountAllowed(usuario)) return credencialesInvalidas();
  if (pendienteNueva(usuario)) {
    if (!await User.exists({ ...credenciales.filtroVersion(usuario), password: usuario.password })) return credencialesInvalidas();
    return respuestaPendiente(usuario);
  }
  const token = await generarToken(usuario);
  if (!token) return credencialesInvalidas();
  return { _id: usuario._id, nombre: usuario.nombre, email: usuario.email,
    rol: usuario.rol, roles: require('./accountRoles').roles(usuario), estado: usuario.estado, emailVerifiedAt: usuario.emailVerifiedAt ?? null, token };
};
const logout = (sesionId, usuarioId) => Sesion.deleteOne({ _id: sesionId, usuarioId });
const solicitarRecuperacion = datos => {
  const email = typeof datos?.email === 'string' ? datos.email.trim().toLowerCase() : '';
  recuperacionService.encolar(email);
};
const restablecerPassword = async datos => {
  const invalido = () => { throw fallo(400, 'Enlace invalido o vencido'); };
  const { token, password } = datos || {};
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) return invalido();
  politica.validarPassword(password);
  const filtro = { tokenHash: Recuperacion.hashToken(token), expiresAt: { $gt: new Date() } };
  const recuperacion = await Recuperacion.findOne(filtro);
  if (!recuperacion) return invalido();
  const usuario = await User.findById(recuperacion.usuarioId);
  if (!credenciales.vigente(usuario) || usuario.authenticationMode === 'external' || credenciales.version(usuario) !== credenciales.version(recuperacion)) return invalido();
  const hash = await politica.hashPassword(password);
  if (!await Recuperacion.exists({ ...filtro, _id: recuperacion._id, expiresAt: { $gt: new Date() } })) return invalido();
  // El CAS consume lógicamente TODA la generación de enlaces. No gastar el token
  // antes de la escritura: un fallo previo permite reintento sin perder acceso.
  if (!await credenciales.cambiarConVersion(usuario, hash, recuperacion.expiresAt)) return invalido();
  try { await Recuperacion.deleteOne({ _id: recuperacion._id }); }
  catch { console.error('recuperacion_limpieza_pendiente'); } // Ya inválido; no convertir éxito en fallo.
  return { mensaje: 'Contraseña actualizada. Inicia sesion de nuevo.' };
};
const guardarTelefono = async (datos, usuario) => {
  if (!usuario?._id || !['cliente', 'vendedor'].includes(usuario.rol)) throw fallo(403, 'No tenés acceso a esta configuración.');
  if (!datos || Object.keys(datos).length !== 1 || !Object.hasOwn(datos, 'telefono') || typeof datos.telefono !== 'string') throw fallo(400, 'Enviá únicamente el teléfono.');
  const valor = datos.telefono.trim();
  if (valor && (!/^\+[1-9][0-9 ()-]{6,24}$/.test(valor) || !/^\+[1-9][0-9]{7,14}$/.test(valor.replace(/[ ()-]/g, '')))) throw fallo(400, 'Ingresá un teléfono con código de país, por ejemplo +504 9999 9999.');
  const telefono = valor.replace(/[ ()-]/g, '');
  const actualizado = await require('../repositories/userRepository').actualizarPorId(usuario._id, { telefono });
  if (!actualizado) throw fallo(404, 'Cuenta no disponible.');
  return { telefono: actualizado.telefono || '' };
};
module.exports = { guardarTelefono, registrar, login, logout, solicitarRecuperacion, restablecerPassword };
