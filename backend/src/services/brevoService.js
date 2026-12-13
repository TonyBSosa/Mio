// HTTPS únicamente; sin SDK, redirecciones, logs de respuestas ni fallback SMTP.
const errorSeguro = (code, deliveryDisposition = 'ambiguous') => Object.assign(new Error('No se pudo enviar el correo'), { code, deliveryDisposition });
async function enviarBrevo(config, mensaje, { fetchImpl = globalThis.fetch, deadlineMs = 20000 } = {}) {
  const controller = new AbortController();
  let timer;
  try {
    return await Promise.race([
      (async () => {
        const response = await fetchImpl('https://api.brevo.com/v3/smtp/email', {
          method: 'POST', redirect: 'error', signal: controller.signal,
          headers: { 'api-key': config.apiKey, 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify({
            sender: { email: config.from }, to: [{ email: mensaje.to, contactPixelTrackingConsent: false }],
            subject: mensaje.subject, textContent: mensaje.text,
            // Autenticación en texto plano: misma URL visible y destino, sin botón HTML.
            // Comprobar en el mensaje recibido si Brevo conserva el enlace directo.
          }),
        });
        // No leer ni devolver el cuerpo: puede reflejar direcciones, enlaces o secretos.
        await response.body?.cancel();
        if (response.status !== 201) throw errorSeguro(
          [401, 403].includes(response.status) ? 'EAUTH' :
          response.status === 429 ? 'ERATELIMIT' : 'EPROVIDER',
          response.status === 429 ? 'temporary' : response.status >= 400 && response.status < 500 ? 'permanent' : 'ambiguous');
        return { accepted: [mensaje.to] };
      })(),
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          reject(errorSeguro('EDELIVERYTIMEOUT'));
          controller.abort();
        }, deadlineMs);
      }),
    ]);
  } catch (error) {
    // No conservar cause, mensajes, body ni cabeceras del transporte.
    throw errorSeguro(['EAUTH', 'ERATELIMIT', 'EPROVIDER', 'EDELIVERYTIMEOUT'].includes(error?.code)
      ? error.code : 'ECONNECTION', error?.deliveryDisposition);
  } finally { clearTimeout(timer); controller.abort(); }
}
module.exports = { enviarBrevo };
