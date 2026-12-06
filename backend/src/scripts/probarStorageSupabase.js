// Ejecutar manualmente con --run-staging. No carga dotenv, servidor, comercio ni MongoDB.
const { randomBytes, createHash } = require('node:crypto');
const { setTimeout: delay } = require('node:timers/promises');
class ProbeError extends Error {
  constructor(code) { super('Prueba de Storage no completada'); this.code = code; }
}
function configuration(env = process.env, args = process.argv.slice(2)) {
  const ref = env.SUPABASE_STAGING_PROJECT_REF;
  let url;
  try { url = new URL(env.SUPABASE_URL); } catch { throw new ProbeError('CONFIG_INVALID'); }
  if (args.length !== 1 || args[0] !== '--run-staging' || env.NODE_ENV !== 'test' ||
      env.COMMERCE_ENABLED !== 'false' || env.MONGO_URI || env.JWT_SECRET || env.MIO_DEV_PROFILE ||
      !/^[a-z0-9]{20}$/.test(ref || '') ||
      url.origin !== 'https://' + ref + '.supabase.co' || url.pathname !== '/' ||
      url.search || url.hash || url.username || url.password ||
      env.SUPABASE_COMPROBANTES_BUCKET !== 'comprobantes' ||
      !/^sb_secret_[A-Za-z0-9_-]{10,512}$/.test(env.SUPABASE_SERVICE_ROLE_KEY || ''))
    throw new ProbeError('CONFIG_INVALID');
  return { origin: url.origin, ref, bucket: env.SUPABASE_COMPROBANTES_BUCKET,
    key: env.SUPABASE_SERVICE_ROLE_KEY };
}
async function fictitiousImage() {
  const sharp = require('sharp');
  const svg = Buffer.from('<svg width="320" height="180" xmlns="http://www.w3.org/2000/svg"><rect width="320" height="180" fill="#edf4f1"/><text x="24" y="65" font-family="sans-serif" font-size="22">MIO STAGING</text><text x="24" y="105" font-family="sans-serif" font-size="16">IMAGEN FICTICIA - SIN VALOR</text></svg>');
  const buffer = await sharp(svg).png().toBuffer();
  return require('../services/validarComprobante')({ buffer, size: buffer.length, mimetype: 'image/png' });
}
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
async function run({ args, sleep = (ms, signal) => delay(ms, undefined, { signal }),
  log = value => console.log(JSON.stringify(value)), signal } = {}) {
  const result = { status: 'FAILED', checks: [], cleanup: 'NOT_REQUIRED' };
  let phase = 'configuracion', storage, client, config, objectKey, attempted = false, failure;
  const step = async (name, operation) => {
    phase = name; signal?.throwIfAborted();
    await operation(); result.checks.push(name); log({ etapa: name, resultado: 'OK' });
  };
  try {
    config = configuration(process.env, args);
    // Importar proveedores solamente después de aprobar las guardas.
    storage = require('../services/comprobanteStorage');
    const { createClient } = require('@supabase/supabase-js');
    client = createClient(config.origin, config.key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { fetch: (url, options) => fetch(url, { ...options, signal: AbortSignal.timeout(15000) }) },
    });
    objectKey = Array.from({ length: 3 }, () => randomBytes(12).toString('hex')).join('/') + '.webp';
    // Referencia sintética para recuperación manual si el proceso termina forzosamente.
    log({ objeto_ficticio: objectKey, bucket: config.bucket });
    const image = await fictitiousImage();
    const folder = objectKey.slice(0, objectKey.lastIndexOf('/'));
    const filename = objectKey.slice(objectKey.lastIndexOf('/') + 1);
    const listed = async () => {
      const { data, error } = await client.storage.from(config.bucket).list(folder, { search: filename, limit: 2 });
      if (error || !Array.isArray(data)) throw new ProbeError('LIST_FAILED');
      return data.some(item => item.name === filename);
    };
    const checkedUrl = value => {
      const url = new URL(value);
      if (url.origin !== config.origin || url.pathname !== '/storage/v1/object/sign/' + config.bucket + '/' + objectKey ||
          url.username || url.password || url.hash || !url.searchParams.get('token'))
        throw new ProbeError('SIGNED_URL_INVALID');
      return url.href;
    };
    const get = url => fetch(url, { redirect: 'error', cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache' }, signal: AbortSignal.timeout(15000) });
    const sameImage = async url => {
      const response = await get(url);
      if (response.status !== 200) {
        await response.body?.cancel(); throw new ProbeError('DOWNLOAD_FAILED');
      }
      if (digest(Buffer.from(await response.arrayBuffer())) !== digest(image))
        throw new ProbeError('CONTENT_MISMATCH');
    };
    const denied = async (url, code) => {
      const response = await get(url);
      const status = response.status;
      await response.body?.cancel();
      // Un timeout, 429 o 5xx NO acredita privacidad ni vencimiento.
      if (![400, 401, 403, 404].includes(status)) throw new ProbeError(code);
    };
    await step('privacidad_y_carga', async () => {
      attempted = true; // El upload podría completarse aunque se pierda su respuesta.
      await storage.subir(objectKey, image); // El adaptador exige bucket privado.
      if (!await listed()) throw new ProbeError('UPLOAD_NOT_FOUND');
    });
    await step('acceso_publico_rechazado', () =>
      denied(config.origin + '/storage/v1/object/public/' + config.bucket + '/' + objectKey, 'PUBLIC_ACCESSIBLE'));
    let first;
    await step('url_firmada_y_contenido', async () => {
      const signed = await storage.firmar(objectKey);
      if (signed.duraSegundos !== 60) throw new ProbeError('TTL_INVALID');
      first = checkedUrl(signed.url); await sameImage(first);
    });
    phase = 'espera_vencimiento';
    log({ etapa: phase, segundos: 65 });
    await sleep(65000, signal);
    await step('url_vencida_rechazada', () => denied(first, 'EXPIRY_NOT_ENFORCED'));
    await step('objeto_existe_con_url_nueva', async () => {
      const signed = await storage.firmar(objectKey);
      const fresh = checkedUrl(signed.url);
      if (fresh === first) throw new ProbeError('SIGNED_URL_NOT_RENEWED');
      await sameImage(fresh);
    });
    await step('error_controlado', async () => {
      const missing = 'mio-probe-missing-' + randomBytes(12).toString('hex');
      const { error } = await client.storage.getBucket(missing);
      if (!error || ![400, 404].includes(Number(error.status))) throw new ProbeError('NEGATIVE_PROBE_INVALID');
      const original = process.env.SUPABASE_COMPROBANTES_BUCKET;
      try {
        process.env.SUPABASE_COMPROBANTES_BUCKET = missing; // Solo lectura, mismo proyecto staging.
        try { await storage.firmar(objectKey); }
        catch (error) { if (error?.status === 503) return; throw error; }
        throw new ProbeError('NEGATIVE_PROBE_NOT_REJECTED');
      } finally { process.env.SUPABASE_COMPROBANTES_BUCKET = original; }
    });
  } catch (error) {
    failure = { etapa: phase, codigo: signal?.aborted ? 'CANCELLED' :
      error instanceof ProbeError ? error.code : 'OPERATION_FAILED' };
  } finally {
    if (attempted) {
      try {
        await storage.eliminar(objectKey); // Solo la clave generada por esta ejecución.
        const folder = objectKey.slice(0, objectKey.lastIndexOf('/'));
        const name = objectKey.slice(objectKey.lastIndexOf('/') + 1);
        const { data, error } = await client.storage.from(config.bucket).list(folder, { search: name, limit: 2 });
        if (error || !Array.isArray(data) || data.some(item => item.name === name))
          throw new ProbeError('DELETE_NOT_CONFIRMED');
        result.cleanup = 'DELETED'; result.checks.push('eliminacion_confirmada');
      } catch {
        result.cleanup = 'PENDING'; result.objeto_ficticio = objectKey; result.bucket = config.bucket;
        failure ||= { etapa: 'eliminacion', codigo: 'CLEANUP_FAILED' };
      }
    }
  }
  if (failure) result.error = failure;
  else result.status = 'PASSED';
  return result; // Nunca incluir claves, URLs firmadas, tokens o errores originales.
}
if (require.main === module) {
  const controller = new AbortController();
  const interrupt = () => controller.abort();
  process.on('SIGINT', interrupt); process.on('SIGTERM', interrupt);
  run({ signal: controller.signal }).then(result => {
    console.log(JSON.stringify(result));
    if (result.status !== 'PASSED') process.exitCode = 1;
  }).catch(() => { console.error('supabase_storage_prueba: ERROR_INTERNO'); process.exitCode = 1; })
    .finally(() => { process.off('SIGINT', interrupt); process.off('SIGTERM', interrupt); });
}
module.exports = { configuration, run };
