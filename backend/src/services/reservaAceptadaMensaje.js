function mensajeReserva(base) {
  return {
    subject: 'Tu reserva ha sido aceptada — MIO',
    text: 'Hola, tu solicitud de reserva ha sido aceptada por el vendedor.\n\n' +
      'Ingresa a MIO para consultar los detalles y los pasos para completar tu compra:\n' +
      new URL('/cliente/inicio', base).href +
      '\n\nConsulta siempre su estado actual en MIO. Este aviso no confirma un pago ni una entrega.',
  };
}
module.exports = { mensajeReserva };
