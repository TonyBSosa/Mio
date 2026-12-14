const explorarPublicoRepository = require("../repositories/explorarPublicoRepository");

const { formatearPerfilPublico } = require('./perfilVendedorService');

const crearMapaUsuarios = (usuarios = []) => {
  const mapa = new Map();
  for (const u of usuarios) {
    if (u && u._id) {
      mapa.set(String(u._id), u);
    }
  }
  return mapa;
};

const esVendedorVisible = (vendedorId, mapaUsuarios) => {
  if (!mapaUsuarios || mapaUsuarios.size === 0) {
    return false;
  }
  return mapaUsuarios.has(String(vendedorId));
};

const formatearPerfil = perfil => {
  const { nombrePublico, descripcion, facebook, instagram, tiktok, whatsapp, enlaceLive } = formatearPerfilPublico(perfil);
  return { vendedorId: perfil.vendedorId, nombrePublico, descripcion, facebook, instagram, tiktok, whatsapp, enlaceLive };
};
const tienePerfilVisible = (vendedorId, perfiles) => perfiles.some(p => String(p.vendedorId) === String(vendedorId));

const formatearEvento = (live, perfiles) => {
  const vendedorId = live.vendedorId ? live.vendedorId.toString() : "";
  const perfil = perfiles.find(
    (perfilItem) => perfilItem.vendedorId.toString() === vendedorId
  );

  return {
    _id: live._id,
    nombre: live.nombre,
    descripcion: live.descripcion,
    fecha: live.fecha,
    estado: live.estado,
    vendedorId: live.vendedorId,
    nombrePublico:
      (perfil && perfil.nombrePublico) || ""
  };
};

const listarVendedores = async () => {
  await require('./adminAccountService').expireDue();
  const [perfiles, usuariosActivos] = await Promise.all([
    explorarPublicoRepository.listarPerfilesActivos(),
    explorarPublicoRepository.listarVendedoresUsuariosActivos()
  ]);

  const mapaUsuarios = crearMapaUsuarios(usuariosActivos);

  return perfiles
    .filter((perfil) => esVendedorVisible(perfil.vendedorId, mapaUsuarios))
    .map((perfil) => formatearPerfil(perfil));
};

const listarEventos = async () => {
  await require('./adminAccountService').expireDue();
  const [perfiles, eventos, usuariosActivos] = await Promise.all([
    explorarPublicoRepository.listarPerfilesActivos(),
    explorarPublicoRepository.listarEventosPublicos(),
    explorarPublicoRepository.listarVendedoresUsuariosActivos()
  ]);

  const mapaUsuarios = crearMapaUsuarios(usuariosActivos);

  return eventos
    .filter((evento) => esVendedorVisible(evento.vendedorId, mapaUsuarios) && tienePerfilVisible(evento.vendedorId, perfiles))
    .map((evento) => formatearEvento(evento, perfiles));
};

const buscar = async (texto) => {
  if (typeof texto !== 'string' || texto.length > 120) {
    throw Object.assign(new Error('Busqueda invalida'), { status: 400, mensaje: 'La búsqueda admite hasta 120 caracteres' });
  }
  await require('./adminAccountService').expireDue();
  const textoLimpio = texto.trim();

  if (!textoLimpio) {
    return {
      vendedores: [],
      eventos: []
    };
  }

  const [perfiles, eventos, perfilesActivos, usuariosActivos] =
    await Promise.all([
      explorarPublicoRepository.buscarPerfiles(textoLimpio),
      explorarPublicoRepository.buscarEventos(textoLimpio),
      explorarPublicoRepository.listarPerfilesActivos(),
      explorarPublicoRepository.listarVendedoresUsuariosActivos()
    ]);

  const mapaUsuarios = crearMapaUsuarios(usuariosActivos);

  return {
    vendedores: perfiles
      .filter((perfil) => esVendedorVisible(perfil.vendedorId, mapaUsuarios))
      .map((perfil) => formatearPerfil(perfil)),
    eventos: eventos
      .filter((evento) => esVendedorVisible(evento.vendedorId, mapaUsuarios) && tienePerfilVisible(evento.vendedorId, perfilesActivos))
      .map((evento) => formatearEvento(evento, perfilesActivos))
  };
};

module.exports = {
  listarVendedores,
  listarEventos,
  buscar
};
