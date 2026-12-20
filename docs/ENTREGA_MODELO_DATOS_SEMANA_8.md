# Modelo de datos — evidencia para la entrega de semana 8

> Antecedente histórico recuperado en M10. Sus valores pertenecen al
> [snapshot de semana 8](evidencias/db-export-semana-8.json), no a una nueva captura.
> Para el modelo vigente consultar [MODELO-DATOS-ACTUAL.md](MODELO-DATOS-ACTUAL.md).

Fecha local: 5 de diciembre de 2026 (America/Tegucigalpa).
Fuente: MongoDB DEV existente, con guardas de perfil, worktree propietario, réplica, carpeta y marcador de instalación aprobadas. No se conectó Atlas ni producción.

## Valores para el formulario

| Campo | Valor del export |
|---|---|
| ¿Cuántas tablas tiene tu export? | **15** colecciones de negocio |
| ¿Cuántas relaciones declara tu export? | **44** referencias lógicas Mongoose |
| Nombre exacto de la tabla con más filas | **productos** (6 documentos) |

Texto para la regla de negocio:

> Cada tienda puede tener su propio código de producto, pero un mismo vendedor no puede registrar dos productos con el mismo código. MongoDB lo protege mediante el índice compuesto UNIQUE vendedorId_1_codigo_1 sobre vendedorId y codigo, con filtro parcial codigo de tipo string. El índice fue consultado en la base DEV; no es únicamente una validación de la pantalla o de Mongoose.

Las 44 relaciones son referencias declaradas mediante `ref` en esquemas Mongoose, incluidas 22 hacia usuarios excluidos del export de negocio; las otras 22 enlazan colecciones exportadas. **MongoDB no impone ninguna FOREIGN KEY**: el número de claves foráneas del motor es 0. Si el formulario usa «claves foráneas» como requisito SQL literal, esta diferencia debe explicarse al docente. No deben presentarse las referencias como integridad referencial automática.

## Evidencia y límites

[snapshot original](evidencias/db-export-semana-8.json) contiene `generado_at`, `motor`, `tablas` con `nombre`, `filas`, `columnas`/`pk`, `indices`, `relaciones`, `politicas_rls`, más `control_acceso: servidor` y `verificacion_path` donde se identificó el control en código. El formato sigue los campos visibles en las capturas; no se ha confirmado un esquema JSON adicional del módulo 3 ni probado el archivo contra el validador del curso.

Se registran únicamente nombres, estructura, hashes de esquemas/control de acceso y conteos. No contiene documentos de compradores, nombres, correos, credenciales, teléfonos, archivos, URI ni datos bancarios. Las columnas proceden de los esquemas; los conteos y los índices proceden de MongoDB. No se afirma que las validaciones Mongoose sean validadores de colección del motor.

- Colecciones creadas consultadas: 20, antes de excluir autenticación.
- Excluidas: usuarios, sesiones, recuperaciones, identidades_externas y desafios_identidad. Son cuentas, sesiones, recuperación y pruebas de autenticación; sus referencias se conservan como vínculos externos cuando corresponde.
- Colecciones de negocio exportadas: 15; cinco contienen datos de prueba existentes.
- `deseos` tiene un modelo, pero no una colección creada en esta base: no se cuenta ni se crea artificialmente.
- `_dev_metadata` es técnica: no se cuenta como negocio.
- Los índices `_id_` y secundarios provienen del catálogo real. No se crearon índices ni se escribieron registros para esta revisión.
- Las colecciones auditorias_administrativas, auditorias_comerciales y auditorias_identidad ya existían. Incluir su estructura no implementa ni habilita una pantalla de auditoría, que sigue excluida por decisión del titular.

Los esquemas inspeccionados pertenecen al commit `54b8617628157e13d6876e0659e45f4d58b0c8b0` del worktree propietario de DEV y no tenían modificaciones locales. Los hashes de cada esquema permiten comprobar su procedencia. En el momento de generar el export, esa versión funcional difería de main: este export **no acredita que todas esas colecciones y sus consumidores estén desplegados**, ni incorpora su implementación a main. Algunos `verificacion_path` corresponden a ese snapshot, por lo que el verificador del curso puede no encontrarlos en main. No se amplía la publicación funcional por inferencia.

El resultado real **no alcanza el mínimo académico de 20 tablas de negocio**, aunque existe un esquema coherente con MIO. Tampoco se promete el puntaje mínimo del evaluador. No se agregan colecciones o datos para forzar esa cuota.

## Reproducción segura

Desde un worktree autorizado con Node y dependencias ya instaladas:

```text
node backend/src/scripts/exportarModeloDatos.js --dev-root RUTA_ABSOLUTA_DEL_WORKTREE_DEV_PROPIETARIO
```

El script reutiliza `scripts/dev/config.cjs` del propietario. Rechaza una instancia ajena y no arranca, detiene o reinicia servicios. No admite una URI arbitraria, no carga `.env` de producción y no sobrescribe un export existente. Para una nueva captura, conservar primero el archivo anterior fuera del árbol publicado.

Los conteos son exactos por consulta y se leen secuencialmente; no constituyen un snapshot transaccional de todas las colecciones al mismo instante. Deben regenerarse si cambia la base antes de declarar valores diferentes.

## Verificación de este cambio

`node --test backend/test/modelo-datos-export.test.js`: 4 pruebas aprobadas, cero fallos y cero omitidas. Cubren exclusión de autenticación, ausencia de lectura de documentos, relaciones anidadas/arrays, rechazo de metadatos inválidos y argumentos que podrían apuntar a proveedores externos. Además se validó el JSON generado y el índice único real.

No se ejecutó regresión comercial ni se arrancó otro runner DEV: se añadió una herramienta manual de solo lectura y documentación, sin cambiar comportamiento de la aplicación ni las fixtures. Ningún servicio fue detenido. Consumo: tokens entrada/salida/cache, llamadas, archivos abiertos y tiempo de localización N/D.

## Ajuste tras la validación del curso

El evaluador reconoció 15 colecciones, sus PK, 44 relaciones, 45 índices y cinco colecciones con datos; también aceptó la fecha del export. La cuota de 20 colecciones sigue sin alcanzarse. Rechazó el texto de regla pegado en el formulario por tener 271 caracteres frente al mínimo de 300: utilizar el párrafo completo de esta guía.

Se agregó `control_acceso: servidor` y `verificacion_path: backend/src/services/comprobanteService.js` también en la raíz del JSON, manteniendo la evidencia por colección. Es una declaración de autorización en la API y no una política RLS de MongoDB. El archivo citado existe en main y comprueba propiedad/rol antes del acceso al comprobante. El exportador emite la declaración global solo cuando hay evidencia de servidor para al menos dos colecciones y existe el archivo de verificación. No se modificaron conteos, índices, datos, fecha de captura o servicios. El resultado de esta corrección en la plataforma queda pendiente de una nueva validación.

## Integración de la versión funcional TK-01

El titular autorizó después integrar TK-01 85a9a18 a main. Sus esquemas no cambiaron respecto al commit 54b8617 registrado en el export. La captura de datos conserva su fecha, conteos y procedencia DEV; integrar código no demuestra que esos datos estén presentes en producción. Se conserva la declaración de acceso en la raíz y la exclusión de la pantalla de auditoría para la entrega; esta integración no agrega una pantalla por requisitos académicos.
