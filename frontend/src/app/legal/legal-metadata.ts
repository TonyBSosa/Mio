export const LEGAL_DOCUMENT_META = {
  estadoDocumento: 'Borrador pendiente de revisión legal definitiva',
  ultimaActualizacionIso: '2026-11-28',
  ultimaActualizacionTexto: '28 de noviembre de 2026',
  terminosVersion: '2026-11-28-borrador',
  privacidadVersion: '2026-11-28-borrador',
} as const;

export interface AceptacionLegalPayload {
  terminosAceptados: boolean;
  terminosVersion: string;
  privacidadVersion: string;
}

export function construirAceptacionLegalActual(): AceptacionLegalPayload {
  return {
    terminosAceptados: true,
    terminosVersion: LEGAL_DOCUMENT_META.terminosVersion,
    privacidadVersion: LEGAL_DOCUMENT_META.privacidadVersion,
  };
}
