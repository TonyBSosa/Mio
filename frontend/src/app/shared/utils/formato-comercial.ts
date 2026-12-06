import { registerLocaleData } from '@angular/common';
import localeEsHn from '@angular/common/locales/es-HN';

registerLocaleData(localeEsHn, 'es-HN');

export function formatearMontoEsHn(valor: number | string | null | undefined): string {
  const numero = Number(valor ?? 0);
  if (!Number.isFinite(numero)) return '0.00';
  return numero.toLocaleString('es-HN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatearMonedaHnl(valor: number | string | null | undefined): string {
  return `L ${formatearMontoEsHn(valor)}`;
}

export function formatearCentavosHnl(
  centavos: number | null | undefined,
  conSimbolo = true,
): string {
  const monto = Number(centavos ?? 0) / 100;
  return conSimbolo ? `L ${formatearMontoEsHn(monto)}` : formatearMontoEsHn(monto);
}

export function formatearFechaHoraEsHn(
  fecha: string | Date | null | undefined,
  respaldo = 'Sin fecha',
): string {
  if (!fecha) return respaldo;
  const d = fecha instanceof Date ? fecha : new Date(fecha);
  if (Number.isNaN(d.getTime())) return respaldo;
  return d.toLocaleString('es-HN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatearFechaBreveEsHn(
  fecha: string | Date | null | undefined,
  respaldo = 'Sin fecha',
): string {
  if (!fecha) return respaldo;
  const d = fecha instanceof Date ? fecha : new Date(fecha);
  if (Number.isNaN(d.getTime())) return respaldo;
  return d.toLocaleString('es-HN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function traducirEstadoConexion(estado?: string | null): string {
  switch (estado) {
    case 'connected':
      return 'Conectado';
    case 'connecting':
    case 'reconnecting':
      return 'Reconectando';
    case 'disconnected':
      return 'Desconectado';
    case 'ended':
      return 'Transmisión cerrada';
    case 'error':
      return 'Con incidencia';
    default:
      return 'Desconectado';
  }
}

export function traducirAccionSimulador(tipo: string): string {
  const mapa: Record<string, string> = {
    viewers: '+25 espectadores',
    like: '+Me gusta',
    gift: '+Regalo',
    follow: '+Seguidor',
    disconnect: 'Simular corte',
    reconnect: 'Reconectar',
    error: 'Simular error',
    end: 'Cerrar LIVE',
  };
  return mapa[tipo] || tipo;
}

export function traducirTipoComentario(tipo?: string | null): string {
  const mapa: Record<string, string> = {
    clara: 'Solicitud clara',
    ambigua: 'Por revisar',
    inexistente: 'Código no hallado',
    agotado: 'Sin stock',
    duplicada: 'Duplicada',
    consulta: 'Consulta',
    negacion: 'Descartado',
    general: 'Comentario',
  };
  return (tipo && mapa[tipo]) || 'Comentario';
}
