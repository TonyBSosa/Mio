const ADAPTER_REGISTRY = {
  render: {
    providerId: 'render',
    integrationKind: 'readonly_api_key',
    officialApi: 'GET https://api.render.com/v1/metrics/{cpu,memory,bandwidth}',
    docsUrl: 'https://api-docs.render.com/reference/get-cpu-metrics',
    obtainableMetrics: ['CPU de servicio', 'Memoria de servicio', 'Ancho de banda (egress)'],
    minPermissions: 'Render API Key (solo lectura) + Service ID',
    recommendedPollFreq: 'Cada 5–15 min',
    limitations: 'Metrics Streaming OpenTelemetry requiere plan Pro o superior.',
  },
  'mongodb-atlas': {
    providerId: 'mongodb-atlas',
    integrationKind: 'specific_permissions',
    officialApi: 'MongoDB Atlas Admin API v2 (/api/atlas/v2/groups/{groupId}/clusters)',
    docsUrl: 'https://www.mongodb.com/docs/atlas/reference/api-rest/',
    obtainableMetrics: ['Estado del clúster', 'Métricas básicas de proceso'],
    minPermissions: 'Atlas API Key con rol Organization/Project Read Only',
    recommendedPollFreq: 'Cada 15–60 min',
    limitations: 'Free clusters (M0) restringen métricas de hardware y profiler en tiempo real.',
  },
  supabase: {
    providerId: 'supabase',
    integrationKind: 'specific_permissions',
    officialApi: 'Supabase Management API / Storage list()',
    docsUrl: 'https://supabase.com/docs/reference/api/introduction',
    obtainableMetrics: ['Lista de objetos en bucket privado', 'Tamaño acumulado por objeto'],
    minPermissions: 'Service Role en bucket o Management Read-Only',
    recommendedPollFreq: 'Bajo demanda / diario',
    limitations: 'Egress HTTP directo del navegador no es observable sin Management API.',
  },
  'euler-stream': {
    providerId: 'euler-stream',
    integrationKind: 'paid_plan_only',
    officialApi: 'GET https://www.eulerstream.com/docs/api/rate-limits (/accounts/me/rate_limits)',
    docsUrl: 'https://www.eulerstream.com/docs/api/rate-limits',
    obtainableMetrics: ['Límites de tasa y cuota restante'],
    minPermissions: 'EULER_API_KEY',
    recommendedPollFreq: 'Cada 5–15 min cuando esté activo',
    limitations: 'Community (1,500 req/día) excluye endpoints Business de identidad. Experimento 11.3 desactivado.',
  },
  'tiktok-developers': {
    providerId: 'tiktok-developers',
    integrationKind: 'no_official_api',
    officialApi: 'Sin API oficial de cuotas/facturación para Login Kit',
    docsUrl: 'https://developers.tiktok.com/docs/en/login-kit-web',
    obtainableMetrics: ['Solo eventos OAuth observados localmente y estado de aprobación manual'],
    minPermissions: 'N/A',
    recommendedPollFreq: 'Manual',
    limitations: 'Los scopes solicitados en código no equivalen a permisos aprobados en producción.',
  },
  brevo: {
    providerId: 'brevo',
    integrationKind: 'readonly_api_key',
    officialApi: 'GET https://api.brevo.com/v3/account',
    docsUrl: 'https://developers.brevo.com/reference/getaccount',
    obtainableMetrics: ['Plan activo', 'Créditos de envío restantes (plan[].credits)'],
    minPermissions: 'BREVO_API_KEY (solo lectura de cuenta)',
    recommendedPollFreq: 'Cada 15–60 min',
    limitations: 'Confirmación de entrega al buzón requiere webhooks transaccionales (no habilitados).',
  },
  'github-actions': {
    providerId: 'github-actions',
    integrationKind: 'readonly_api_key',
    officialApi: 'GET /repos/{owner}/{repo}/actions/billing/usage (o /users/{user}/settings/billing/actions)',
    docsUrl: 'https://docs.github.com/en/rest/billing',
    obtainableMetrics: ['Minutos CI consumidos', 'Cuota mensual incluida'],
    minPermissions: 'GitHub PAT read-only (plan/billing)',
    recommendedPollFreq: 'Diario',
    limitations: 'Repositorios públicos no consumen minutos gratuitos; privados tienen 2,000 min/mes.',
  },
  aws: {
    providerId: 'aws',
    integrationKind: 'manual_only',
    officialApi: 'AWS Cost Explorer / CloudWatch (no utilizado actualmente por MIO)',
    docsUrl: 'https://aws.amazon.com/pricing/',
    obtainableMetrics: ['Comparativa de referencia únicamente'],
    minPermissions: 'No aplica (sin cuenta AWS activa en MIO)',
    recommendedPollFreq: 'Manual',
    limitations: 'No forma parte de la infraestructura activa de MIO.',
  },
};

async function queryReadOnlyAdapter(providerId, { fetchImpl = null } = {}) {
  const meta = ADAPTER_REGISTRY[providerId];
  if (!meta) return { supported: false, status: 'unknown_provider' };
  // En INFRA-05 no se ejecutan llamadas externas automáticas ni sin credenciales explícitas.
  if (!fetchImpl) {
    return {
      supported: true,
      executed: false,
      status: 'external_calls_disabled',
      meta,
    };
  }
  try {
    const res = await fetchImpl(meta);
    return { supported: true, executed: true, status: 'ok', data: res, meta };
  } catch (err) {
    return { supported: true, executed: true, status: 'adapter_error', error: err?.code || 'ADAPTER_ERROR', meta };
  }
}

module.exports = { ADAPTER_REGISTRY, queryReadOnlyAdapter };
