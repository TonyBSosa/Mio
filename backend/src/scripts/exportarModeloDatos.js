// Metadatos únicamente: no busca documentos, no crea colecciones ni índices.
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const AUTH = new Set(['usuarios', 'sesiones', 'recuperaciones', 'identidades_externas', 'desafios_identidad']);
const ACCESS = {
  productos: 'backend/src/repositories/productoRepository.js',
  pedidos: 'backend/src/repositories/pedidoRepository.js',
  clientes: 'backend/src/repositories/clienteRepository.js',
  comprobantes: 'backend/src/services/comprobanteService.js',
  solicitudes_apartado: 'backend/src/services/solicitudApartadoService.js',
  auditorias_administrativas: 'backend/src/services/adminAccountService.js',
};
function inventory(root) {
  const directory = path.join(root, 'backend/src/models');
  return fs.readdirSync(directory).filter(file => file.endsWith('.js')).sort().map(file => {
    const filename = path.join(directory, file);
    const model = require(filename);
    return { model, archivo: 'backend/src/models/' + file,
      sha256: createHash('sha256').update(fs.readFileSync(filename)).digest('hex') };
  });
}
function structure(model, names) {
  const columnas = [], relaciones = [];
  function visit(schema, prefix = '') {
    schema.eachPath((name, field) => {
      const full = prefix + name;
      columnas.push({ nombre: full, tipo: field.instance, pk: full === '_id',
        obligatorio_odm: Boolean(field.isRequired) });
      const ref = field.options.ref || field.getEmbeddedSchemaType?.()?.options?.ref;
      if (typeof ref === 'string') {
        if (!names.has(ref)) throw new Error('REFERENCE_MODEL_UNKNOWN');
        relaciones.push({ columna: full, tabla_referencia: names.get(ref), columna_referencia: '_id',
          tipo: 'referencia_logica_mongoose', impuesta_por_motor: false });
      }
      if (field.schema) visit(field.schema, full + '.');
    });
  }
  visit(model.schema);
  return { columnas, relaciones };
}
async function buildExport({ db, models, root, now = () => new Date() }) {
  const actual = await db.listCollections({}, { nameOnly: true }).toArray();
  const existing = new Set(actual.filter(c => c.type === undefined || c.type === 'collection').map(c => c.name));
  const byCollection = new Map(models.map(item => [item.model.collection.name, item]));
  const names = new Map(models.map(item => [item.model.modelName, item.model.collection.name]));
  const unknown = [...existing].filter(name => !name.startsWith('_') && !name.startsWith('system.') && !byCollection.has(name));
  if (unknown.length) throw new Error('COLLECTION_WITHOUT_SCHEMA');
  const tablas = [];
  for (const [nombre, item] of [...byCollection].sort(([a], [b]) => a.localeCompare(b))) {
    if (AUTH.has(nombre) || !existing.has(nombre)) continue;
    const collection = db.collection(nombre);
    const filas = await collection.countDocuments({}, { maxTimeMS: 10000 });
    if (!Number.isSafeInteger(filas) || filas < 0) throw new Error('COUNT_INVALID');
    const indexes = await collection.indexes();
    if (!indexes.some(i => i.key?._id === 1 && Object.keys(i.key).length === 1)) throw new Error('PRIMARY_INDEX_MISSING');
    const estructura = structure(item.model, names);
    const declaredFilters = new Set(item.model.schema.indexes().map(([, options]) => JSON.stringify(options.partialFilterExpression)).filter(Boolean));
    const tabla = { nombre, filas, ...estructura,
      indices: indexes.map(i => ({ nombre: i.name, columnas: i.key, unico: i.name === '_id_' || Boolean(i.unique),
        parcial: Boolean(i.partialFilterExpression), sparse: Boolean(i.sparse),
        ...(i.partialFilterExpression && declaredFilters.has(JSON.stringify(i.partialFilterExpression)) ? { filtro_parcial: i.partialFilterExpression } : {}),
        ...(Number.isFinite(i.expireAfterSeconds) ? { expire_after_seconds: i.expireAfterSeconds } : {}) })),
      politicas_rls: [], esquema_path: item.archivo, esquema_sha256: item.sha256 };
    const access = ACCESS[nombre];
    if (access && fs.existsSync(path.join(root, access))) {
      tabla.control_acceso = 'servidor'; tabla.verificacion_path = access;
      tabla.verificacion_sha256 = createHash('sha256').update(fs.readFileSync(path.join(root, access))).digest('hex');
    }
    tablas.push(tabla);
  }
  if (!tablas.length) throw new Error('NO_BUSINESS_COLLECTIONS');
  const top = [...tablas].sort((a,b) => b.filas - a.filas || a.nombre.localeCompare(b.nombre))[0];
  return { generado_at: now().toISOString(), motor: 'MongoDB', ambiente: 'DEV aislado',
    alcance: 'Metadatos y conteos de fixtures DEV existentes; no producción ni registros personales.',
    origen_columnas: 'Esquemas Mongoose locales; no validadores impuestos por MongoDB.',
    lectura: 'Secuencial; conteos exactos por consulta, sin snapshot transaccional global.',
    ...(tablas.filter(t => t.control_acceso === 'servidor').length >= 2 && fs.existsSync(path.join(root, ACCESS.comprobantes))
      ? { control_acceso: 'servidor', verificacion_path: ACCESS.comprobantes } : {}),
    tablas,
    resumen: { tablas: tablas.length, relaciones: tablas.reduce((n,t) => n + t.relaciones.length, 0),
      claves_foraneas_impuestas_por_motor: 0, tablas_con_datos: tablas.filter(t => t.filas > 0).length,
      tabla_con_mas_filas: top.nombre, filas_maximas: top.filas,
      relaciones_entre_tablas_exportadas: tablas.reduce((n,t) => n + t.relaciones.filter(r => tablas.some(x => x.nombre === r.tabla_referencia)).length, 0) },
    exclusiones: { autenticacion: [...AUTH].filter(name => existing.has(name)).sort(),
      modelos_sin_coleccion: [...byCollection.keys()].filter(name => !existing.has(name)).sort(),
      tecnicas: [...existing].filter(name => name.startsWith('_') || name.startsWith('system.')).sort() },
    notas: ['Las referencias a usuarios se conservan como vínculos lógicos externos; usuarios no cuenta como tabla del negocio.',
      'La ausencia de RLS de MongoDB se documenta con control_acceso servidor solo donde se enlaza código verificado.',
      'No se crean tablas para cumplir mínimos académicos. La pantalla de auditoría continúa fuera del alcance acordado.'] };
}
function argumentsFor(args, defaultRoot) {
  if (args.length !== 2 || args[0] !== '--dev-root') throw new Error('USAGE_DEV_ROOT_REQUIRED');
  const root = fs.realpathSync(args[1]);
  const configFile = path.join(root, 'scripts/dev/config.cjs');
  if (!fs.existsSync(configFile) || !fs.statSync(path.join(root, '.git')).isFile()) throw new Error('DEV_WORKTREE_REQUIRED');
  return { root, output: path.join(defaultRoot, 'docs/db-export.json'), configFile };
}
async function run({ args = process.argv.slice(2), outputRoot = path.resolve(__dirname, '../../..') } = {}) {
  let connection;
  try {
    const config = argumentsFor(args, outputRoot);
    const dev = require(config.configFile);
    if (dev.root !== config.root) throw new Error('DEV_ROOT_MISMATCH');
    // La guarda existente verifica perfil, instancia, replica, dbPath y marcador.
    // No se admiten URI del entorno, Atlas, arranque automático ni bypass.
    connection = await dev.databaseConnection();
    const models = inventory(config.root);
    const result = await buildExport({ db: connection.db, models, root: config.root });
    result.origen_codigo = { commit: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: config.root, encoding: 'utf8', windowsHide: true }).trim(),
      modelos_modificados: execFileSync('git', ['status', '--porcelain', '--', 'backend/src/models'], { cwd: config.root, encoding: 'utf8', windowsHide: true }).trim().length > 0 };
    await connection.close(); connection = null;
    fs.writeFileSync(config.output, JSON.stringify(result, null, 2) + '\n', { flag: 'wx' });
    return { status: 'PASSED', ...result.resumen };
  } catch { return { status: 'FAILED', codigo: 'EXPORT_NOT_COMPLETED', archivo: 'No se sobrescribe ningún export existente.' }; }
  finally { if (connection) await connection.close().catch(() => {}); }
}
if (require.main === module) run().then(result => {
  console.log(JSON.stringify(result)); if (result.status !== 'PASSED') process.exitCode = 1;
}).catch(() => { console.error('EXPORT_FAILED'); process.exitCode = 1; });
module.exports = { AUTH, inventory, structure, buildExport, argumentsFor, run };
