const fallo = mensaje => Object.assign(new Error(mensaje), { status: 400, mensaje });

const TIPOS_ENTREGA = ['local', 'zona_comun', 'punto_comun', 'encomienda'];
const ESTADOS_COBRO_ENVIO = ['por_cobrar', 'pagado'];

const validarTextoOpcional = (valor, max, etiqueta) => {
  if (valor === undefined || valor === null || valor === '') return undefined;
  if (typeof valor !== 'string') throw fallo(`${etiqueta} debe ser texto`);
  const limpio = valor.trim();
  if (!limpio) return undefined;
  if (limpio.length > max) throw fallo(`${etiqueta} puede tener hasta ${max} caracteres`);
  return limpio;
};

// Fecha de calendario, sin conversión de zona horaria.
const validarPlanEntrega = (plan, opciones = {}) => {
  const { exigirCompleto = false } = opciones || {};
  if (!plan || !TIPOS_ENTREGA.includes(plan.tipo)) {
    throw fallo('Elegí entrega en local, punto en común o encomienda');
  }

  // Modo "solo estatus / modalidad": permitido para encomienda y punto en común mientras está pendiente de entrega
  if (plan.soloModalidad === true) {
    if (plan.tipo === 'local') {
      throw fallo('La entrega en local propio utiliza los datos preconfigurados de tu local');
    }
    if (exigirCompleto) {
      throw fallo('Completá los datos de lugar y fecha de entrega antes de confirmar el pedido como entregado');
    }
    return { tipo: plan.tipo, soloModalidad: true };
  }

  if (typeof plan.lugar !== 'string' || !plan.lugar.trim() || plan.lugar.trim().length > 200) {
    throw fallo('Indicá un lugar o dirección de entrega de hasta 200 caracteres');
  }

  const resultado = { tipo: plan.tipo, lugar: plan.lugar.trim() };

  const fecha = plan.fecha;
  const tieneFecha = fecha !== undefined && fecha !== null && String(fecha).trim() !== '';
  if (tieneFecha || plan.tipo !== 'local') {
    const valor = typeof fecha === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(fecha) ? new Date(`${fecha}T12:00:00Z`) : null;
    if (!valor || !Number.isFinite(valor.getTime()) || valor.toISOString().slice(0, 10) !== fecha || fecha < '2000-01-01' || fecha > '2100-12-31') {
      throw fallo('Indicá una fecha de entrega válida entre 2000 y 2100');
    }
    resultado.fecha = fecha;
  }

  const googleMapsUrl = validarTextoOpcional(plan.googleMapsUrl, 500, 'El enlace o referencia de Google Maps');
  if (googleMapsUrl !== undefined) resultado.googleMapsUrl = googleMapsUrl;

  const fotoLocalUrl = validarTextoOpcional(plan.fotoLocalUrl, 500, 'La foto del lugar');
  if (fotoLocalUrl !== undefined) resultado.fotoLocalUrl = fotoLocalUrl;

  const horario = validarTextoOpcional(plan.horario, 120, 'El horario de entrega');
  if (horario !== undefined) resultado.horario = horario;

  const instrucciones = validarTextoOpcional(plan.instrucciones, 300, 'Las instrucciones de entrega');
  if (instrucciones !== undefined) resultado.instrucciones = instrucciones;

  const empresaEnvio = validarTextoOpcional(plan.empresaEnvio, 120, 'El servicio de encomienda');
  if (plan.tipo === 'encomienda' && !empresaEnvio) {
    throw fallo('Indicá el servicio o empresa de entrega para la encomienda');
  }
  if (empresaEnvio !== undefined) resultado.empresaEnvio = empresaEnvio;

  if (plan.costoEnvio !== undefined && plan.costoEnvio !== null && plan.costoEnvio !== '') {
    const costo = Number(plan.costoEnvio);
    if (!Number.isFinite(costo) || costo < 0) {
      throw fallo('El costo de envío debe ser un monto mayor o igual a 0');
    }
    resultado.costoEnvio = costo;
  }

  if (plan.estadoCobroEnvio !== undefined && plan.estadoCobroEnvio !== null && plan.estadoCobroEnvio !== '') {
    if (!ESTADOS_COBRO_ENVIO.includes(plan.estadoCobroEnvio)) {
      throw fallo('El estado de cobro de envío debe ser por cobrar o pagado');
    }
    resultado.estadoCobroEnvio = plan.estadoCobroEnvio;
  }

  const numeroGuia = validarTextoOpcional(plan.numeroGuia, 100, 'El número de guía');
  if (numeroGuia !== undefined) resultado.numeroGuia = numeroGuia;

  const notificadoEn = validarTextoOpcional(plan.notificadoEn, 60, 'La fecha de notificación');
  if (notificadoEn !== undefined) resultado.notificadoEn = notificadoEn;

  return resultado;
};

module.exports = { validarPlanEntrega, TIPOS_ENTREGA };
