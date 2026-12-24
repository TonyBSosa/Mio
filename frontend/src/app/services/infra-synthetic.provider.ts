import { environment } from '../../environments/environment';
import { ExecutiveOverview, InfraPeriod, MetricValue } from '../models/infra.models';

function unavailableMetric(
  description: string,
  unit: string,
  period: string,
  formula?: string,
): MetricValue<number> {
  return {
    value: null,
    displayValue: 'Pendiente de medición',
    unit,
    sourceType: 'NO_DISPONIBLE',
    source: 'Instrumentación INFRA-03 pendiente',
    period,
    updatedAt: null,
    confidence: 'sin_evidencia',
    formula,
    description,
  };
}

export function createUnavailableOverview(
  period: InfraPeriod,
  envName: 'development' | 'test' | 'production' = environment.production ? 'production' : 'development',
): ExecutiveOverview {
  return {
    environment: envName,
    isSynthetic: false,
    updatedAt: null,
    stale: false,
    general: {
      platformHealth: 'unknown',
      backendStatus: 'unknown',
      databaseStatus: 'unknown',
      integrationsStatus: 'unknown',
      activeIncidents: unavailableMetric('Incidencias activas detectadas por el monitor.', 'incidencias', period),
      environmentLabel: envName === 'production' ? 'Producción' : envName === 'test' ? 'Pruebas' : 'Desarrollo local',
    },
    realtime: {
      connectedSellers: unavailableMetric('Vendedores con sesión Socket.IO activa.', 'vendedores', period),
      connectedBuyers: unavailableMetric('Compradores activos en vitrina o carrito.', 'compradores', period),
      activeLives: unavailableMetric('Transmisiones LIVE en estado conectado.', 'LIVE', period),
      commentsPerMinute: unavailableMetric('Comentarios recibidos por minuto en capturas activas.', 'com/min', period),
      reservationsGenerated: unavailableMetric('Solicitudes/reservas creadas en el periodo.', 'reservas', period),
      ordersCompleted: unavailableMetric('Pedidos pagados y entregados en el periodo.', 'pedidos', period),
    },
    resources: {
      cpuPercent: unavailableMetric('Uso de CPU del proceso Node.js.', '%', period),
      memoryMb: unavailableMetric('Memoria RSS del proceso Node.js.', 'MB', period),
      storageMb: unavailableMetric('Almacenamiento usado en MongoDB + Storage.', 'MB', period),
      activeConnections: unavailableMetric('Conexiones Socket.IO abiertas.', 'conexiones', period),
      latencyP95Ms: unavailableMetric('Percentil 95 de respuesta HTTP.', 'ms', period),
      errorRatePercent: unavailableMetric('Porcentaje de respuestas HTTP 5xx.', '%', period, '(5xx / total) * 100'),
    },
    capacity: {
      configuredLimit: {
        value: 50,
        displayValue: '50 (normal) / 1 (obs.)',
        unit: 'LIVE/proceso',
        sourceType: 'MANUAL',
        source: 'cabinaService.js (límite en código)',
        period: 'estático',
        updatedAt: null,
        confidence: 'alta',
        description: 'Tope defensivo configurado en cabinaService.js. No equivale a capacidad demostrada.',
      },
      observedPeak: unavailableMetric('Máximo de LIVE simultáneos observados.', 'LIVE', period),
      validatedCapacity: {
        value: null,
        displayValue: 'Capacidad pendiente de validación',
        unit: 'LIVE',
        sourceType: 'NO_DISPONIBLE',
        source: 'Pruebas de carga INFRA-14',
        period,
        updatedAt: null,
        confidence: 'sin_evidencia',
        description: 'Capacidad máxima acreditada mediante pruebas de carga controladas.',
      },
      availableCapacity: unavailableMetric('Margen restante antes del cuello de botella.', '%', period),
      primaryBottleneck: 'Sin evidencia suficiente (requiere INFRA-03 e INFRA-06)',
      operatingMarginPercent: unavailableMetric('Margen operativo estimado respecto al límite.', '%', period),
      validationStatus: 'Capacidad pendiente de validación',
    },
    financial: {
      monthlySpendUsd: unavailableMetric('Gasto acumulado en infraestructura del mes.', 'USD', period),
      monthlyBudgetUsd: unavailableMetric('Presupuesto mensual configurado.', 'USD', period),
      monthlyProjectionUsd: unavailableMetric('Proyección de cierre mensual.', 'USD', period),
      costPerSellerUsd: unavailableMetric('Costo mensual promedio por vendedor activo.', 'USD', period, 'gasto_mensual / vendedores_activos'),
      mioOwnRevenueUsd: unavailableMetric('Ingresos propios de MIO (suscripciones/planes, excluye ventas de tiendas).', 'USD', period),
      operatingResultUsd: unavailableMetric('Ingresos propios menos gasto de infraestructura.', 'USD', period, 'ingresos_mio - gasto_infra'),
      nextPotentialExpense: 'Pendiente de configurar inventario de proveedores (INFRA-05)',
    },
    growth: {
      registeredSellers: unavailableMetric('Vendedores registrados en la plataforma.', 'vendedores', period),
      activeSellers: unavailableMetric('Vendedores con actividad en el periodo.', 'vendedores', period),
      registeredBuyers: unavailableMetric('Compradores registrados.', 'compradores', period),
      newAccounts: unavailableMetric('Nuevas cuentas creadas en el periodo.', 'cuentas', period),
      retentionPercent: unavailableMetric('Retención de vendedores entre periodos.', '%', period),
      activityTrend: [],
    },
    series: {
      latencyP95: [],
    },
    recommendations: [],
  };
}

export function createSyntheticOverview(period: InfraPeriod): ExecutiveOverview | null {
  if (environment.production) {
    return null;
  }
  const now = '2026-12-22T19:05:00.000Z';
  const sim = (
    value: number,
    unit: string,
    source: string,
    description: string,
    deltaPercent: number | null = null,
    formula?: string,
  ): MetricValue<number> => ({
    value,
    unit,
    sourceType: 'SIMULADO',
    source: `Simulador DEV (${source})`,
    period,
    updatedAt: now,
    confidence: 'baja',
    formula,
    description,
    deltaPercent,
    previousPeriodLabel: 'vs periodo anterior (simulado)',
  });

  return {
    environment: 'development',
    isSynthetic: true,
    updatedAt: now,
    stale: false,
    general: {
      platformHealth: 'healthy',
      backendStatus: 'healthy',
      databaseStatus: 'healthy',
      integrationsStatus: 'degraded',
      activeIncidents: sim(1, 'incidencias', 'infra_incidents', 'Incidencias abiertas en modo simulación DEV.'),
      environmentLabel: 'Desarrollo · SIMULADO',
    },
    realtime: {
      connectedSellers: sim(5, 'vendedores', 'cabina-socket', 'Vendedores conectados en escenario de referencia.', 25),
      connectedBuyers: sim(42, 'compradores', 'ws/http', 'Compradores activos navegando vitrinas.', 12),
      activeLives: sim(5, 'LIVE', 'cabinaService', 'Transmisiones LIVE simultáneas del escenario base.', null),
      commentsPerMinute: sim(100, 'com/min', 'cabinaService', '20 comentarios/min × 5 vendedores.', 18, 'sum(comentarios_minuto_por_live)'),
      reservationsGenerated: sim(75, 'reservas', 'solicitudApartado', '15 reservas por vendedor en 30 min.', 9),
      ordersCompleted: sim(34, 'pedidos', 'pedidoService', 'Pedidos pagados y entregados.', 6),
    },
    resources: {
      cpuPercent: sim(18.4, '%', 'process.cpuUsage', 'Uso de CPU del proceso Node.js.', -2.1),
      memoryMb: sim(142, 'MB', 'process.memoryUsage.rss', 'Memoria RSS del proceso Node.js.', 4.5),
      storageMb: sim(38.6, 'MB', 'db.stats + supabase', 'Uso estimado en Mongo Atlas M0 (512 MB) y Storage.', 3.2),
      activeConnections: sim(19, 'conexiones', 'socket.io', 'Sockets abiertos en /cabina-socket (límite 100).', 5),
      latencyP95Ms: sim(118, 'ms', 'http_histogram', 'Latencia p95 de endpoints API.', -8.4),
      errorRatePercent: sim(0.3, '%', 'http_5xx', 'Porcentaje de errores HTTP 5xx.', -0.1, '(5xx / total) * 100'),
    },
    capacity: {
      configuredLimit: {
        value: 50,
        displayValue: '50 (normal) / 1 (obs.)',
        unit: 'LIVE/proceso',
        sourceType: 'MANUAL',
        source: 'cabinaService.js',
        period: 'estático',
        updatedAt: now,
        confidence: 'alta',
        description: 'Límite configurado en código. En observationOnly el límite actual es 1 por proceso.',
      },
      observedPeak: sim(5, 'LIVE', 'cabinaService', 'Pico máximo simulado de transmisiones simultáneas.'),
      validatedCapacity: {
        value: null,
        displayValue: 'Capacidad pendiente de validación',
        unit: 'LIVE',
        sourceType: 'NO_DISPONIBLE',
        source: 'Pruebas de carga pendientes',
        period,
        updatedAt: now,
        confidence: 'sin_evidencia',
        description: 'No se afirma capacidad máxima sin pruebas de carga reales.',
      },
      availableCapacity: sim(68, '%', 'motor-capacidad', 'Margen disponible estimado respecto a Mongo M0 / Euler.'),
      primaryBottleneck: 'Modo observationOnly (1 captura/proceso) y cuota Euler Business',
      operatingMarginPercent: sim(68, '%', 'motor-capacidad', 'Margen operativo estimado.'),
      validationStatus: 'Capacidad pendiente de validación',
    },
    financial: {
      monthlySpendUsd: sim(0, 'USD', 'inventario-proveedores', 'Gasto fijo actual en servicios gratuitos (Render/Atlas/Supabase).'),
      monthlyBudgetUsd: {
        value: 50,
        unit: 'USD',
        sourceType: 'MANUAL',
        source: 'config:admin',
        period: 'mensual',
        updatedAt: now,
        confidence: 'alta',
        description: 'Presupuesto mensual de referencia configurado.',
      },
      monthlyProjectionUsd: sim(50, 'USD', 'proyeccion-euler', 'Proyección al activar Euler Business 10K.', null),
      costPerSellerUsd: sim(0.5, 'USD', 'unit-economics', 'Costo estimado por vendedor activo bajo escenario Business.', null, 'gasto_mensual / vendedores_activos'),
      mioOwnRevenueUsd: sim(184.26, 'USD', 'simulador-planes', 'Ingresos propios simulados (25 vendedores × L 199 / 27).', 14),
      operatingResultUsd: sim(134.26, 'USD', 'simulador-planes', 'Resultado operativo simulado.', 11, 'ingresos_mio - gasto_infra'),
      nextPotentialExpense: 'Euler Stream Business ($50/mes · L 1,350) al habilitar resolución de identidad LIVE',
    },
    growth: {
      registeredSellers: sim(28, 'vendedores', 'users', 'Vendedores registrados en entorno simulado.'),
      activeSellers: sim(16, 'vendedores', 'lives/pedidos', 'Vendedores activos en el periodo.', 14),
      registeredBuyers: sim(310, 'compradores', 'users', 'Compradores registrados en entorno simulado.', 22),
      newAccounts: sim(19, 'cuentas', 'users', 'Altas recientes en el periodo.', 8),
      retentionPercent: sim(74.5, '%', 'cohortes', 'Retención semanal simulada.', 3.2),
      activityTrend: [
        { label: 'Lun', value: 18 },
        { label: 'Mar', value: 24 },
        { label: 'Mié', value: 21 },
        { label: 'Jue', value: 32 },
        { label: 'Vie', value: 39 },
        { label: 'Sáb', value: 44 },
        { label: 'Dom', value: 36 },
      ],
    },
    series: {
      latencyP95: [
        { label: '18:05', value: 145 },
        { label: '18:15', value: 132 },
        { label: '18:25', value: 128 },
        { label: '18:35', value: 164 },
        { label: '18:45', value: 124 },
        { label: '18:55', value: 112 },
        { label: '19:05', value: 118 },
      ],
    },
    recommendations: [
      {
        id: 'sim-rec-1',
        severity: 'warning',
        title: 'Capacidad de transmisiones pendiente de validar',
        rationale: 'Ejemplo ilustrativo (SIMULADO): en observationOnly el código limita a 1 captura por proceso; se requieren pruebas de carga controladas antes de ampliar.',
        metricRef: 'capacity.validatedCapacity',
        sourceType: 'SIMULADO',
      },
      {
        id: 'sim-rec-2',
        severity: 'info',
        title: 'Próximo salto de gasto identificado: Euler Stream Business',
        rationale: 'Ejemplo ilustrativo (SIMULADO): el plan Community (1,500 req/día) excluye resolución de identidad; el salto mínimo es USD 50/mes (L 1,350).',
        metricRef: 'financial.nextPotentialExpense',
        sourceType: 'SIMULADO',
      },
    ],
  };
}
