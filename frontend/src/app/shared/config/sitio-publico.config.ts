/**
 * Configuración pública editable de MIO.
 * Completa `contactoCorreo` y `contactoWhatsApp` cuando los canales oficiales estén confirmados;
 * mientras estén vacíos, el bloque de contacto no se mostrará en el pie de página.
 */
export const SITIO_PUBLICO_CONFIG = {
  contactoCorreo: '',
  contactoWhatsApp: '',
  contactoWhatsAppUrl: '',
  precioPublicoTexto:
    'Actualmente abrir tu tienda y usar las funciones operativas de MIO no tiene costo de apertura ni comisiones por venta.',
  plazoApartadoTexto:
    'Lo define cada tienda: actualmente puede configurarse en 3 o 7 días para solicitudes desde la vitrina, y puedes ver el vencimiento exacto en «Mis compras».',
  lineaConfianzaHero: 'Sin comisiones por venta · MIO no procesa pagos ni custodia dinero',
} as const;
