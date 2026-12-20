# M10-C6 — documentación final preparada

19/12/2026. Candidata `codex/m10-cierre`, base develop `1602ee7`.
Autorización: documentación final, materiales de demostración y comprobación del
formato de respaldo programado en DEV. No funcionalidades adicionales del producto,
rediseños, integraciones/publicaciones o despliegues. No se hicieron commits,
merges, pushes o etiquetas. El checkout principal conserva sus cambios ajenos.

## Entregables

| Artefacto | Contenido preparado |
| --- | --- |
| [README](../README.md) | Estado actual, ejecución/configuración DEV, pruebas, publicación condicionada e índice; token público y referencias históricas diferenciadas. |
| [Manual](manual.md) | Administrador, vendedor y comprador; acciones, banderas, estados, errores y capturas ficticias. |
| [Arquitectura](arquitectura.md) | Capas, flujos, identidad, modelo, integraciones y límites; sin afirmar inversión completa de dependencias. |
| [Seguridad](seguridad.md) / [permisos](permisos.md) | Autenticación/rol activo, propiedad, archivos privados, auditoría, flags y ADM-01 actual; retira instrucciones de CRUD ya obsoletas. |
| [Pruebas](pruebas.md) | Índice C5/C6, conteos, comandos y límites; mocks/omisiones/navegador/producción separados. |
| [Decisión técnica](decisiones/004-cierre-fase-i.md) | Modelo conservado, embebidos, auditoría, formatos de respaldo, IA y ausencia de cliente formal acreditado. |
| [Demo](DEMO-M10.md) | Guion de 300 segundos, preparación, alternativa con fixtures y recorrido guiado de cuatro pasos por rol. |
| [Contenido HTML](PRESENTACION-CONTENIDO-M10.md) | Ocho secciones, más de 700 palabras y tres visuales locales listos para embeber; autor/segmento/token/enlaces. No HTML maquetado o publicado. |
| [Respaldo/restauración](RESPALDOS-RESTAURACION.md) | Simulacro formato 2, operación/retención, límites de nube y recuperación real pendiente. |
| [Matriz](M10-MATRIZ-CUMPLIMIENTO.md) / [bitácora](bitacora/semana-10.md) | Estados actualizados y brechas preservadas. |

## Evidencia nueva de C6

**Restauración formato 2.** `npm run dev:backup:drill:v2` prepara exclusivamente
fixtures y una réplica loopback propia, sin entradas externas. Reutiliza el
empaquetador programado real.run y su mongodump real con cliente Mongo propietario
y Storage privado simulado. Recupera una copia independiente verificada con
mongorestore a una DB nueva y archivos a un directorio privado.

[Resultado](integracion/m10-c6-restauracion-formato2.json): PASSED, siete documentos,
70 índices y una imagen iguales al origen. Se validan los documentos de aplicación
con Mongoose, tipos BSON, referencias, totales e índice único efectivo. Corrupción,
clave incorrecta y destino no vacío se rechazan. Las 23 colecciones incluyen una
sonda técnica desechable; el inventario de MIO continúa en 22 modelos existentes.
La etiqueta fuente mio_staging corresponde únicamente al namespace del proceso
local aislado, no al staging real. No se leyó Atlas, Drive o un respaldo real.

El primer ensayo se detuvo en la guarda de archivos por faltar el prefijo private/
en la ruta de salida del fixture. Se corrigió el harness, se mantuvo la guarda y se
repitió el recorrido completo. La última repetición añade validación ODM de los
fixtures y es la capturada en el resultado final. No se modificó real.cjs o el
formato; el nuevo script no acepta paquetes del usuario ni es restaurador operativo.

**Pruebas dirigidas.** backup-safety.test.js y real-backup.test.js: 20/20, cero
fallos/omisiones, proveedores simulados. [Resultado](integracion/m10-c6-pruebas-respaldo.json).
La regresión completa C5 permanece fechada y no se presenta como repetida en C6:
no cambió lógica de aplicación. El harness nuevo se validó con su recuperación real.

**Manual.** Se inició sesión con administrador/vendedor/comprador ficticios,
se consultaron pantallas y se cerraron sus sesiones mediante la interfaz. Ocho JPEG
sin alterar incluyen listado/ficha administrativa, dashboard/catálogo/resumen del
vendedor e inicio/vitrina/apartados del comprador. [Manifiesto con hashes](integracion/m10-c6-capturas.json).
No se ejecutaron restricciones, compras, pagos o envíos reales para capturarlas.

Las capturas permiten corregir instrucciones documentales: con carrito experimental
apagado los apartados locales se consultan en Mi perfil; el resumen tiene un embudo
acumulativo del estado actual. No se modificó esa interfaz. Su ancho de navegador
no acredita teléfono físico o PWA offline. La navegación de lectura por rol tampoco
acredita los seis flujos completos de escritura por navegador.

## Validación documental y límites

Se comprueban enlaces locales, rutas y textos contra código, JSON de evidencia,
conteo de las ocho secciones/palabras/visuales, capturas y hashes; se revisa el diff.
[Resultado de cierre](integracion/m10-c6-cierre.json).
Se mantiene el token académico público, sin copiar credenciales, claves de respaldo,
enlaces firmados o configuración privada a documentos. Índice Graphify auxiliar
consultado para real.run/dump/verify y referencias verificados contra código y hash;
sin indexación semántica ni documentos privados.

La matriz conserva **mínimo 20 NO ACREDITADO**. Siguen pendientes seis flujos en
producción, correo/proveedores reales, PWA física, sincronización remota y recuperación
operativa de un paquete real. El roundtrip sintético acredita el formato 2 probado,
no un RPO/RTO, recuperación remota, preparación operativa o nueva capacidad pública.

Manual y materiales están preparados localmente. La versión HTML final requiere
maquetación autocontenida y revisión; no se afirma publicación. Historial/CI del
SHA candidato, etiqueta semana-10 y entrega requieren sus verificaciones y
autorizaciones. No se fabrica actividad ni una acreditación por contar fixtures.

DEV de capturas y réplica del ensayo detenidos; banderas predeterminadas conservadas.
No se instalaron paquetes, cambiaron lockfiles, modelos, servicios, rutas o estilos
de aplicación durante C6. La única adición ejecutable es el harness de verificación
DEV y su entrada dev:*; no se agregó restauración a la aplicación/programador.
Consumo de entrada/salida/cache, llamadas, archivos y localización: N/D.
