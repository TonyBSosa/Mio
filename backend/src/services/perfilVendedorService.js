const perfilVendedorRepository = require("../repositories/perfilVendedorRepository");

const crearModalidadesVacias = () => ({
  local: {
    activo: false,
    direccion: "",
    googleMapsUrl: "",
    fotoUrl: "",
    horario: "",
    referencia: ""
  },
  encomienda: {
    activo: false,
    empresas: "",
    costoReferencia: 0,
    notas: ""
  },
  puntoComun: {
    activo: false,
    zonasFrecuentes: "",
    notas: ""
  }
});

const limpiarTexto = (valor, max = 500) => {
  return typeof valor === "string" ? valor.trim().slice(0, max) : "";
};

const normalizarModalidadesEntrega = (modalidades) => {
  const base = crearModalidadesVacias();
  if (!modalidades || typeof modalidades !== "object") {
    return base;
  }

  const local = modalidades.local && typeof modalidades.local === "object" ? modalidades.local : {};
  const encomienda = modalidades.encomienda && typeof modalidades.encomienda === "object" ? modalidades.encomienda : {};
  const puntoComun = modalidades.puntoComun && typeof modalidades.puntoComun === "object" ? modalidades.puntoComun : {};
  const costo = Number(encomienda.costoReferencia);

  return {
    local: {
      activo: Boolean(local.activo),
      direccion: limpiarTexto(local.direccion, 200),
      googleMapsUrl: limpiarTexto(local.googleMapsUrl, 500),
      fotoUrl: limpiarTexto(local.fotoUrl, 500),
      horario: limpiarTexto(local.horario, 120),
      referencia: limpiarTexto(local.referencia, 250)
    },
    encomienda: {
      activo: Boolean(encomienda.activo),
      empresas: limpiarTexto(encomienda.empresas, 200),
      costoReferencia: Number.isFinite(costo) && costo >= 0 ? costo : 0,
      notas: limpiarTexto(encomienda.notas, 250)
    },
    puntoComun: {
      activo: Boolean(puntoComun.activo),
      zonasFrecuentes: limpiarTexto(puntoComun.zonasFrecuentes, 200),
      notas: limpiarTexto(puntoComun.notas, 250)
    }
  };
};

// Proyección pública compartida; nunca mezclar con User o identidades OAuth.
const urlPublica = valor => {
  if (typeof valor !== 'string' || /[\u0000-\u0020\u007f\\]/.test(valor.trim())) return '';
  try {
    const u = new URL(valor.trim());
    if (u.protocol !== 'https:' || u.username || u.password ||
        require('node:net').isIP(u.hostname.replace(/^\[|\]$/g, '')) ||
        !u.hostname.includes('.') || /(?:^|\.)(?:localhost|local|internal)$/.test(u.hostname)) return '';
    return u.href;
  } catch { return ''; }
};
const formatearPerfilPublico = (perfil = {}) => {
  perfil = perfil || {};
  const modalidades = normalizarModalidadesEntrega(perfil.modalidadesEntrega);
  const vacias = crearModalidadesVacias();
  for (const tipo of Object.keys(vacias)) {
    if (!modalidades[tipo].activo) modalidades[tipo] = vacias[tipo];
  }
  modalidades.local.googleMapsUrl = urlPublica(modalidades.local.googleMapsUrl);
  modalidades.local.fotoUrl = urlPublica(modalidades.local.fotoUrl);
  const telefono = limpiarTexto(perfil.whatsapp, 120);
  return {
    nombrePublico: limpiarTexto(perfil.nombrePublico, 150),
    descripcion: limpiarTexto(perfil.descripcion, 500),
    facebook: urlPublica(perfil.facebook), instagram: urlPublica(perfil.instagram),
    tiktok: urlPublica(perfil.tiktok), enlaceLive: urlPublica(perfil.enlaceLive),
    whatsapp: perfil.mostrarWhatsApp === false || !/^\+?[\d ()-]{7,40}$/.test(telefono) ? '' : telefono,
    mostrarPrecios: perfil.mostrarPrecios !== false,
    mostrarWhatsApp: perfil.mostrarWhatsApp !== false,
    modalidadesEntrega: modalidades,
  };
};

const crearPerfilVacio = (vendedorId) => {
  return perfilVendedorRepository.crearPerfil({
    vendedorId,
    nombrePublico: "",
    descripcion: "",
    facebook: "",
    instagram: "",
    tiktok: "",
    whatsapp: "",
    enlaceLive: "",
    modalidadesEntrega: crearModalidadesVacias(),
    activo: true
  });
};

const obtenerMiPerfil = async (vendedorId) => {
  const perfil = await perfilVendedorRepository.buscarPorVendedor(vendedorId);

  if (perfil) {
    return perfil;
  }

  return crearPerfilVacio(vendedorId);
};

const guardarMiPerfil = (vendedorId, data = {}) => {
  const {
    nombrePublico,
    descripcion,
    facebook,
    instagram,
    tiktok,
    whatsapp,
    enlaceLive,
    modalidadesEntrega
  } = data;

  const actualizacion = {
    vendedorId,
    nombrePublico: limpiarTexto(nombrePublico, 150),
    descripcion: limpiarTexto(descripcion, 500),
    facebook: limpiarTexto(facebook, 300),
    instagram: limpiarTexto(instagram, 300),
    tiktok: limpiarTexto(tiktok, 300),
    whatsapp: limpiarTexto(whatsapp, 120),
    enlaceLive: limpiarTexto(enlaceLive, 300),
    activo: true
  };

  for (const campo of ['mostrarPrecios', 'mostrarWhatsApp']) {
    if (data[campo] !== undefined) {
      if (typeof data[campo] !== 'boolean') throw Object.assign(new Error('Preferencia de vitrina invalida'), { status: 400, mensaje: 'Preferencia de vitrina invalida' });
      actualizacion[campo] = data[campo];
    }
  }
  if (modalidadesEntrega !== undefined) {
    actualizacion.modalidadesEntrega = normalizarModalidadesEntrega(modalidadesEntrega);
  }

  return perfilVendedorRepository.actualizarPorVendedor(vendedorId, actualizacion);
};

module.exports = {
  obtenerMiPerfil,
  guardarMiPerfil,
  normalizarModalidadesEntrega,
  formatearPerfilPublico,
  urlPublica
};
