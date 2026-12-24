const RESPONSE_GUIDES = {
  mongo_storage: {
    whatHappened: 'El almacenamiento observado en MongoDB se acerca o supera el umbral configurado (referencia Atlas M0: 512 MB).',
    whatToInspect: [
      'Revisar el desglose por colecciones en /admin/centro-control/infraestructura.',
      'Verificar el tamaño de telemetría INFRA frente al presupuesto máximo (35 MB).',
    ],
    adminActions: [
      'Evaluar si el crecimiento proviene de datos comerciales legítimos o de telemetría/auditoría.',
      'Revisar escalón Atlas Flex (~$8/mes) en /admin/centro-control/costos.',
    ],
    technicalActions: [
      'Comprobar políticas TTL e índices no utilizados.',
      'Archivar registros históricos antiguos fuera del clúster M0 si corresponde.',
    ],
    risksIfNoAction: 'Bloqueo de escrituras en MongoDB Atlas M0 al alcanzar 512 MB, impidiendo reservas, pedidos y login.',
  },
  high_memory: {
    whatHappened: 'La memoria RSS del proceso Node.js superó el umbral orientativo configurado (sin extrapolar % si el límite del host es desconocido).',
    whatToInspect: [
      'Revisar gráfica de memoria RSS y Heap en /admin/centro-control/en-vivo.',
      'Verificar cuántas capturas LIVE y sockets están activos en /admin/centro-control/transmisiones.',
    ],
    adminActions: [
      'Evitar habilitar nuevas incorporaciones masivas hasta confirmar estabilidad.',
      'Verificar si existen transmisiones prolongadas abiertas innecesariamente.',
    ],
    technicalActions: [
      'Revisar tamaño de buffers, roomCache y conjuntos seen en liveCollector/transport.',
      'Ejecutar ciclo de pruebas de memoria y validar en contenedor Linux de 512 MB.',
    ],
    risksIfNoAction: 'Terminación abrupta del proceso por OOM Killer en Render Free/Starter (512 MB).',
  },
  live_interrupted: {
    whatHappened: 'Una o más capturas LIVE se interrumpieron o presentaron fallos de reconexión.',
    whatToInspect: [
      'Inspeccionar el detalle de la transmisión en /admin/centro-control/transmisiones.',
      'Revisar estado de Euler Stream y errores recientes del proveedor.',
    ],
    adminActions: [
      'Confirmar con el vendedor si la transmisión en TikTok finalizó o sufrió caída de red.',
      'Recordar al vendedor que la vitrina manual continúa operando como respaldo.',
    ],
    technicalActions: [
      'Revisar logs de reconnects/timeouts en tiktokProvider.js y eulerCollector.',
      'Confirmar que no existan capturas huérfanas tras el cierre.',
    ],
    risksIfNoAction: 'Pérdida potencial de comentarios en TikTok durante el intervalo de desconexión.',
  },
  live_discarded_comments: {
    whatHappened: 'Se detectaron comentarios descartados localmente o colas próximas al límite (20 eventos/s o cola pendiente).',
    whatToInspect: [
      'Revisar contadores de descartados, duplicados y cola pendiente en /admin/centro-control/transmisiones.',
    ],
    adminActions: [
      'Evaluar si el vendedor está recibiendo una ráfaga superior a la cuota configurada.',
    ],
    technicalActions: [
      'Revisar tiempos de transacción MongoDB (p95) y contención sobre productos con alta demanda.',
    ],
    risksIfNoAction: 'Solicitudes de apartado no procesadas durante picos de comentarios.',
  },
  euler_quota: {
    whatHappened: 'Las solicitudes observadas hacia Euler Stream superan el umbral preventivo o la cuota diaria de referencia (1,500 req/día Community).',
    whatToInspect: [
      'Revisar consumo diario y respuestas 429 en /admin/centro-control/infraestructura.',
    ],
    adminActions: [
      'Confirmar plan vigente de Euler y evaluar si se requiere Euler Business ($50/mes) en /admin/centro-control/costos.',
    ],
    technicalActions: [
      'Verificar que el experimento de identidad 11.3 permanezca desactivado y evitar bucles de reconexión.',
    ],
    risksIfNoAction: 'Rechazo de nuevas conexiones LIVE externas por cuota agotada.',
  },
  budget_exceeded: {
    whatHappened: 'El costo mensual confirmado o proyectado se acerca o supera el presupuesto mensual configurado.',
    whatToInspect: [
      'Revisar desglose por proveedor y simulador en /admin/centro-control/costos.',
    ],
    adminActions: [
      'Ajustar presupuesto autorizado o aplicar estrategia de mínimo costo antes de aprobar ampliaciones.',
    ],
    technicalActions: [
      'Priorizar optimizaciones de egress (deltas Socket.IO) y almacenamiento antes de subir planes.',
    ],
    risksIfNoAction: 'Desviación financiera respecto al presupuesto aprobado por el propietario.',
  },
  unexpected_restart: {
    whatHappened: 'El proceso backend reportó un arranque reciente tras un posible reinicio o suspensión de instancia.',
    whatToInspect: [
      'Verificar instanceId, uptime y estado de MongoDB en /admin/centro-control/en-vivo.',
    ],
    adminActions: [
      'Confirmar si se trató de un despliegue planificado, suspensión de Render Free (15 min inactivo) o caída inesperada.',
    ],
    technicalActions: [
      'Revisar logs del servidor/Render y verificar que las capturas activas se hayan limpiado sin dejar estado inconsistente.',
    ],
    risksIfNoAction: 'Interrupción de sesiones LIVE activas y pérdida de telemetría en memoria previa al reinicio.',
  },
  generic: {
    whatHappened: 'Una métrica operativa superó el umbral orientativo configurado.',
    whatToInspect: [
      'Revisar el panel correspondiente dentro del Centro de Control.',
    ],
    adminActions: [
      'Reconocer la alerta si está bajo revisión o ajustar el umbral si corresponde a un valor orientativo inicial.',
    ],
    technicalActions: [
      'Correlacionar la métrica disparadora con logs de backend y estado de proveedores.',
    ],
    risksIfNoAction: 'Degradación progresiva de la experiencia o saturación de cuotas gratuitas.',
  },
};

function getGuide(guideKey) {
  return RESPONSE_GUIDES[guideKey] || RESPONSE_GUIDES.generic;
}

module.exports = { RESPONSE_GUIDES, getGuide };
