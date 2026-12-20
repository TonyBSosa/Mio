// Metadatos únicamente: no busca documentos, no crea colecciones ni índices.
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const AUTH = new Set(['usuarios', 'sesiones', 'recuperaciones', 'identidades_externas', 'desafios_identidad']);
const SUPPORT = new Set(['auditorias_administrativas', 'auditorias_identidad', 'titulares_emisor']);
const ACCESS = {
  productos: 'backend/src/repositories/productoRepository.js',
  pedidos: 'backend/src/repositories/pedidoRepository.js',
  clientes: 'backend/src/repositories/clienteRepository.js',
  comprobantes: 'backend/src/services/comprobanteService.js',
  solicitudes_apartado: 'backend/src/services/solicitudApartadoService.js',
  auditorias_administrativas: 'backend/src/services/adminAccountService.js',
  auditorias_comerciales: 'backend/src/services/carritoService.js',
  auditorias_identidad: 'backend/src/services/externalIdentityService.js',
  confirmaciones_compra: 'backend/src/services/carritoService.js',
  deseos: 'backend/src/services/deseoService.js',
  emisores_externos: 'backend/src/services/externalIdentityService.js',
  lives: 'backend/src/repositories/liveRepository.js',
  notificaciones_reserva: 'backend/src/services/notificacionReservaService.js',
  observaciones_live: 'backend/src/live/cabinaService.js',
  perfiles_vendedores: 'backend/src/repositories/perfilVendedorRepository.js',
  reclamaciones_reserva: 'backend/src/services/deferredBuyerLinkService.js',
  titulares_emisor: 'backend/src/services/deferredBuyerLinkService.js',
};
// Relaciones ya usadas por consumidores, aunque el esquema no declare ref.
// Es metadato del exportador: no modifica modelos, índices, permisos ni documentos.
const DOCUMENTED_REFS = {
  notificaciones_reserva: { path: ACCESS.notificaciones_reserva,
    fields: { reservaId: 'SolicitudApartado', compradorId: 'User', vendedorId: 'User' } },
  observaciones_live: { path: ACCESS.observaciones_live,
    fields: { vendedorId: 'User', liveId: 'Live', emisorId: 'EmisorExterno',
      productoContextoId: 'Producto', productoId: 'Producto', solicitudId: 'SolicitudApartado' } },
  reclamaciones_reserva: { path: ACCESS.reclamaciones_reserva,
    fields: { identityId: 'IdentidadExterna', usuarioId: 'User', reservaId: 'SolicitudApartado',
      emisorId: 'EmisorExterno', vendedorId: 'User', liveId: 'Live' } },
  titulares_emisor: { path: ACCESS.titulares_emisor, fields: { usuarioId: 'User' } },
};
const canonical = value => JSON.stringify(value && typeof value === 'object'
  ? Array.isArray(value) ? value.map(v => JSON.parse(canonical(v)))
    : Object.fromEntries(Object.keys(value).sort().map(k => [k, JSON.parse(canonical(value[k]))]))
  : value ?? null);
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
  const columnas = [], relaciones = [], embebidos = [];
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
      if (field.schema) {
        embebidos.push({ ruta: full, forma: field.$isMongooseDocumentArray ? 'lista' : 'documento',
          identificador_propio: Boolean(field.schema.path('_id')), coleccion_independiente: false });
        visit(field.schema, full + '.');
      }
    });
  }
  visit(model.schema);
  for (const ruta of Object.keys(model.schema.nested || {})) {
    if (!embebidos.some(e => e.ruta === ruta)) embebidos.push({ ruta, forma: 'campos_agrupados',
      identificador_propio: false, coleccion_independiente: false });
  }
  const documented = DOCUMENTED_REFS[model.collection.name];
  for (const [columna, ref] of Object.entries(documented?.fields || {})) {
    const field = model.schema.path(columna);
    if (!field || relaciones.some(r => r.columna === columna)) continue;
    if (field.instance !== 'ObjectId' || !names.has(ref)) throw new Error('DOCUMENTED_REFERENCE_INVALID');
    relaciones.push({ columna, tabla_referencia: names.get(ref), columna_referencia: '_id',
      tipo: 'referencia_logica_servidor', impuesta_por_motor: false, verificacion_path: documented.path });
  }
  return { columnas, relaciones, embebidos };
}

async function inspectRelation(db, model, relation, targets) {
  const target = targets.get(relation.tabla_referencia)?.model;
  const scoped = Boolean(model.schema.path('vendedorId') && target?.schema.path('vendedorId'));
  // Solo IDs y conteos dentro de Mongo. Nunca devolver documentos, valores o ejemplos.
  const rows = await db.collection(model.collection.name).aggregate([
    { $project: { referencia: '$' + relation.columna, vendedor: '$vendedorId' } },
    { $unwind: '$referencia' },
    { $match: { referencia: { $ne: null } } },
    { $lookup: { from: relation.tabla_referencia, let: { id: '$referencia' },
      pipeline: [{ $match: { $expr: { $eq: ['$_id', '$$id'] } } },
        { $project: { _id: 1, ...(scoped ? { vendedorId: 1 } : {}) } }, { $limit: 1 }], as: 'destinos' } },
    { $group: { _id: null, referencias: { $sum: 1 },
      tipos_invalidos: { $sum: { $cond: [{ $eq: [{ $type: '$referencia' }, 'objectId'] }, 0, 1] } },
      sin_destino: { $sum: { $cond: [{ $eq: [{ $size: '$destinos' }, 0] }, 1, 0] } },
      otra_tienda: { $sum: scoped ? { $cond: [{ $and: [
        { $gt: [{ $size: '$destinos' }, 0] },
        { $ne: ['$vendedor', { $arrayElemAt: ['$destinos.vendedorId', 0] }] },
      ] }, 1, 0] } : 0 } } },
    { $project: { _id: 0, referencias: 1, tipos_invalidos: 1, sin_destino: 1, otra_tienda: 1 } },
  ], { maxTimeMS: 10000 }).toArray();
  const counts = rows[0] || { referencias: 0, tipos_invalidos: 0, sin_destino: 0, otra_tienda: 0 };
  if (Object.keys(counts).sort().join(',') !== 'otra_tienda,referencias,sin_destino,tipos_invalidos' ||
      Object.values(counts).some(n => !Number.isSafeInteger(n) || n < 0)) throw new Error('REFERENCE_COUNTS_INVALID');
  return { tabla: model.collection.name, columna: relation.columna, destino: relation.tabla_referencia,
    ...counts, propiedad_tienda_comprobada: scoped };
}

async function buildExport({ db, models, root, now = () => new Date() }) {
  const actual = await db.listCollections({}, { nameOnly: false }).toArray();
  const existing = new Set(actual.filter(c => c.type === undefined || c.type === 'collection').map(c => c.name));
  const byCollection = new Map(models.map(item => [item.model.collection.name, item]));
  const names = new Map(models.map(item => [item.model.modelName, item.model.collection.name]));
  const unknown = [...existing].filter(name => !name.startsWith('_') && !name.startsWith('system.') && !byCollection.has(name));
  if (unknown.length) throw new Error('COLLECTION_WITHOUT_SCHEMA');
  const tablas = [], comprobaciones = [];
  for (const [nombre, item] of [...byCollection].sort(([a], [b]) => a.localeCompare(b))) {
    if (AUTH.has(nombre) || !existing.has(nombre)) continue;
    const collection = db.collection(nombre);
    const filas = await collection.countDocuments({}, { maxTimeMS: 10000 });
    if (!Number.isSafeInteger(filas) || filas < 0) throw new Error('COUNT_INVALID');
    const indexes = await collection.indexes();
    if (!indexes.some(i => i.key?._id === 1 && Object.keys(i.key).length === 1)) throw new Error('PRIMARY_INDEX_MISSING');
    const estructura = structure(item.model, names);
    const declaredFilters = new Set(item.model.schema.indexes().map(([, options]) => JSON.stringify(options.partialFilterExpression)).filter(Boolean));
    const missingIndexes = item.model.schema.indexes().filter(([key, options]) => !indexes.some(index =>
      JSON.stringify(index.key) === JSON.stringify(key) && (!options.name || index.name === options.name) &&
      Boolean(index.unique) === Boolean(options.unique) && Boolean(index.sparse) === Boolean(options.sparse) &&
      canonical(index.partialFilterExpression) === canonical(options.partialFilterExpression) &&
      index.expireAfterSeconds === options.expireAfterSeconds && !index.hidden));
    for (const relation of estructura.relaciones) {
      comprobaciones.push(await inspectRelation(db, item.model, relation, byCollection));
    }
    const tabla = { nombre, filas, ...estructura,
      clasificacion: SUPPORT.has(nombre) ? 'administracion_identidad' : 'negocio',
      validador_mongo_presente: Boolean(Object.keys(actual.find(c => c.name === nombre)?.options?.validator || {}).length),
      indices_declarados_no_observados: missingIndexes.map(([columnas, o]) => ({ columnas,
        nombre: o.name || null, unico: Boolean(o.unique), parcial: Boolean(o.partialFilterExpression) })),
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
  const totals = key => comprobaciones.reduce((n, c) => n + c[key], 0);
  const missingIndexes = tablas.reduce((n, t) => n + t.indices_declarados_no_observados.length, 0);
  const hallazgos = totals('tipos_invalidos') + totals('sin_destino') + totals('otra_tienda') + missingIndexes;
  return { generado_at: now().toISOString(), motor: 'MongoDB', ambiente: 'DEV aislado',
    alcance: 'Metadatos y conteos agregados de fixtures DEV existentes; no producción ni registros personales.',
    origen_columnas: 'Esquemas Mongoose locales; no validadores impuestos por MongoDB.',
    lectura: 'Secuencial; conteos exactos por consulta, sin snapshot transaccional global.',
    ...(tablas.filter(t => t.control_acceso === 'servidor').length >= 2
      ? { control_acceso: 'servidor', verificacion_path: tablas.find(t => t.control_acceso === 'servidor').verificacion_path } : {}),
    tablas,
    resumen: { tablas: tablas.length, relaciones: tablas.reduce((n,t) => n + t.relaciones.length, 0),
      entidades_negocio: tablas.filter(t => t.clasificacion === 'negocio').length,
      registros_administracion_identidad: tablas.filter(t => t.clasificacion !== 'negocio').length,
      claves_foraneas_impuestas_por_motor: 0, tablas_con_datos: tablas.filter(t => t.filas > 0).length,
      tabla_con_mas_filas: top.nombre, filas_maximas: top.filas,
      relaciones_entre_tablas_exportadas: tablas.reduce((n,t) => n + t.relaciones.filter(r => tablas.some(x => x.nombre === r.tabla_referencia)).length, 0) },
    exclusiones: { autenticacion: [...AUTH].filter(name => existing.has(name)).sort(),
      modelos_sin_coleccion: [...byCollection.keys()].filter(name => !existing.has(name)).sort(),
      tecnicas: [...existing].filter(name => name.startsWith('_') || name.startsWith('system.')).sort() },
    esquemas: models.map(({ model }) => ({ coleccion: model.collection.name,
      clasificacion: AUTH.has(model.collection.name) ? 'autenticacion' : SUPPORT.has(model.collection.name) ? 'administracion_identidad' : 'negocio',
      existente_en_base: existing.has(model.collection.name) })).sort((a,b) => a.coleccion.localeCompare(b.coleccion)),
    integridad: { resultado: hallazgos ? 'CON_OBSERVACIONES' : totals('referencias') ? 'SIN_HALLAZGOS_EN_REFERENCIAS_OBSERVADAS' : 'SIN_REFERENCIAS_OBSERVADAS',
      relaciones_con_datos: comprobaciones.filter(c => c.referencias > 0).length,
      referencias_observadas: totals('referencias'), tipos_invalidos: totals('tipos_invalidos'),
      sin_destino: totals('sin_destino'), otra_tienda: totals('otra_tienda'), indices_declarados_no_observados: missingIndexes, comprobaciones,
      limites: 'Lecturas secuenciales sin snapshot global. No verifica roles/estados ni referencias polimórficas; cero referencias no acredita un flujo.' },
    notas: ['Las referencias a usuarios se conservan como vínculos lógicos externos; usuarios no cuenta como tabla del negocio.',
      'resumen.tablas conserva el formato histórico; entidades_negocio excluye además registros de administración e identidad.',
      'Los documentos embebidos no se cuentan como colecciones. La aceptación de MongoDB no acredita el mínimo académico de 20.',
      'La ausencia de RLS de MongoDB se documenta con control_acceso servidor solo donde se enlaza código verificado.',
      'No se crean tablas para cumplir mínimos académicos. La pantalla de auditoría continúa fuera del alcance acordado.'] };
}
function argumentsFor(args, defaultRoot) {
  if (![2, 4].includes(args.length) || args[0] !== '--dev-root' ||
      (args.length === 4 && (args[2] !== '--output' || !/^docs\/[a-zA-Z0-9_./-]+\.json$/.test(args[3]) || args[3].split('/').includes('..'))))
    throw new Error('USAGE_DEV_ROOT_REQUIRED');
  const root = fs.realpathSync(args[1]);
  const configFile = path.join(root, 'scripts/dev/config.cjs');
  if (!fs.existsSync(configFile) || !fs.statSync(path.join(root, '.git')).isFile()) throw new Error('DEV_WORKTREE_REQUIRED');
  return { root, output: path.join(defaultRoot, args[3] || 'docs/db-export.json'), configFile };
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
      exportador_sha256: createHash('sha256').update(fs.readFileSync(__filename)).digest('hex'),
      exportador_modificado: execFileSync('git', ['status', '--porcelain', '--', 'backend/src/scripts/exportarModeloDatos.js'], { cwd: outputRoot, encoding: 'utf8', windowsHide: true }).trim().length > 0,
      modelos_modificados: execFileSync('git', ['status', '--porcelain', '--', 'backend/src/models'], { cwd: config.root, encoding: 'utf8', windowsHide: true }).trim().length > 0 };
    await connection.close(); connection = null;
    fs.mkdirSync(path.dirname(config.output), { recursive: true });
    fs.writeFileSync(config.output, JSON.stringify(result, null, 2) + '\n', { flag: 'wx' });
    return { status: 'PASSED', ...result.resumen, integridad: result.integridad.resultado };
  } catch { return { status: 'FAILED', codigo: 'EXPORT_NOT_COMPLETED', archivo: 'No se sobrescribe ningún export existente.' }; }
  finally { if (connection) await connection.close().catch(() => {}); }
}
if (require.main === module) run().then(result => {
  console.log(JSON.stringify(result)); if (result.status !== 'PASSED') process.exitCode = 1;
}).catch(() => { console.error('EXPORT_FAILED'); process.exitCode = 1; });
module.exports = { AUTH, SUPPORT, inventory, structure, inspectRelation, buildExport, argumentsFor, run };
