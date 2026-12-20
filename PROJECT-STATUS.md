# Estado compacto de MIO — limpieza documental publicada

## Limpieza documental y presentación

Responsable autorizó commit, integración y producción de los dos cambios. Nueve
informes INCREMENTO-7.*.md retirados de la raíz; recuperables en Git, con referencias
históricas ajustadas. Presentación: Base de datos queda «MongoDB y Mongoose.»;
solo se retiró el paréntesis solicitado, con procedencia/hash actualizados.
PR #34 integrado en main/develop como 93e9645, preservando TK-03 existente.

Publicación web selectiva desde Live a667b80: commit 02d40f0, deploy
 dep-dcjsu3m1egvs73cpi9dg, observado Live el 20/12/2026. API sin redespliegue.
No se incorporó TK-03 a producción ni se cambiaron configuración, flags o datos.
Auto-Deploy Off; baseline anterior: dep-dcjls356e07s73devo1g / a667b80.
HTTPS posterior: HTML con SHA256 esperado y texto correcto; inicio/login idénticos,
62 recursos PWA sin cambios y salud API 200/ok. Evidencia:
docs/integracion/limpieza-presentacion-publicacion.json.

JSDOM/Sharp, diff y referencias Git aprobados. CI candidata, PR, main, develop y
producción aprobado: integración 213 Node/274 Angular; producción 212/272;
25 Node omitidas por entorno en ambos, cero fallos, build correcto con avisos CSS
previos. No se repitieron wrappers Mongo locales por este alcance documental.
Checkout principal/cambios ajenos preservados; sin servicios DEV ni instalaciones.
Este cierre solo añade documentación y no requiere otro despliegue.
Consumo de tokens/cache/llamadas/archivos/tiempo de localización: N/D.

## Limpieza documental local

Retirados los nueve informes INCREMENTO-7.*.md de la raíz a petición del responsable;
sin consumidores de aplicación/pruebas, conservados en Git en la base
8997f607bff283081f21559ba5eb879e7b25b49e de origin/develop. README y dos referencias
históricas indican cómo consultarlos. Rama codex/limpieza-incrementos, worktree
.worktrees/limpieza-incrementos; checkout principal y cambios ajenos intactos.
Solo documentación: sin servicios, fixtures, dependencias ni cambios funcionales.
Validación: diff, referencias históricas y hash del HTML original; Graphify sin
índice disponible, contraste mediante rg. Sin regresión funcional por este alcance.
Responsable autoriza commit, integración y publicación de ambos cambios. Main y
develop remotos b00741f incluyen TK-03 aún no publicado en web; se preserva en Git.
La publicación web se prepara desde Live a667b80, incorporando solo esta limpieza;
API y configuración existentes no requieren cambios. Integración/despliegue en curso.
Consumo de tokens/cache/llamadas/archivos/tiempo de localización: N/D.

Corrección textual posterior solicitada: la fila Base de datos de la presentación
queda «MongoDB y Mongoose.». Se retiró únicamente el paréntesis sobre el docente;
comparación byte a byte contra HEAD confirma el alcance. Manifiesto de integridad
actualizado con hash/tamaño nuevos y procedencia anterior conservada. Sin cambios
visuales; validación estructural con dependencias existentes, sin activar DEV.

## Autorización y base

El responsable aprobó integrar TK-02 con main vigente, preservar otros avances,
validar localmente/CI y publicar en Render si no hay bloqueos. No cambiar detector
ni reparar históricos automáticamente. Worktree independiente tk-02-integracion,
rama codex/tk-02-integracion. Remotos comprobados: main 980360a, develop 51cabbe;
árboles iguales y main conserva la historia M10. Merge local e9f7ef2 incorpora
TK-02 ed0cf63 sin conflictos y conserva ambos ancestros. Código idéntico al aprobado.
Checkout principal y cambios ajenos, demás worktrees y presentación intactos.

## Validación posterior

npm run dev:test aprobado: 194 unitarias backend, 94 del grupo Mongo transaccional,
177 internas de reservas, 28 credenciales y 272 Angular, cero fallos/omisiones.
No sumar grupos anidados. Build correcto con 11 avisos CSS previos. Smokes
comercial 8/8 y vitrina 13/13. Mongo local real, proveedores simulados, perfil DEV
propio y dependencias existentes; sin instalaciones ni actualizaciones.
DEV detenido, demo temporal retirada y flags por defecto apagados.

Clasificación LIVE se conserva con comercio activo; etiqueta neutral no sustituye
sujeto estable o acreditación. Trazas live_processing y processingTraceId privados,
sin datos sensibles. No cambian detector, modelos/índices, arranque, filtros de
históricos, lockfiles o presentación; no hay migración ni variable nueva.

## Históricos y publicación

Número remoto de afectados desconocido; sin nuevas consultas, credenciales,
permisos o reparaciones. Es un riesgo operativo preexistente, no un bloqueo de
esta corrección preventiva: sus filtros/datos permanecen iguales y se previenen
nuevas reclasificaciones. Impide declarar saneados inventario/historial antiguos.
Resolución futura: conteos con acceso confirmado y reparación concreta aprobada.
Evaluación: docs/TK-02-PUBLICACION.md.

PR #33 integrada preservando ancestros; main y develop avanzaron sin force a
a667b80. CI de push/PR y de ambas ramas aprobado. CI backend: 212 aprobadas,
25 omitidas por entorno, cero fallos; no sustituye Mongo local sin omisiones.
API/web publicadas manualmente en Render con a667b80 y estado Live. Salud API,
inicio, login y ngsw.json: 200 tras publicación (20/12/2026 04:49 UTC).
Configuración/flags intactos, Auto-Deploy Off, sin migraciones. Rollback previo
51cabbe disponible; no revierte datos y reintroduce el defecto preventivo.

## Evidencia y siguiente paso

docs/integracion/tk02-integracion.json registra pruebas, CI y despliegues. Cierre
documental posterior sin cambios funcionales ni necesidad de redesplegar.
Protocolo: docs/TK-02-LIVE-PROTOCOLO.md. Durante LIVE,
filtrar logs API por live_processing y requestId igual al processingTraceId de la
fila privada. Solo live_commit acredita resultado; commit incierto exige revisar
estado. No se ha ejecutado el LIVE real. Consumo de tokens/cache/llamadas/archivos
abiertos/tiempo de localización: N/D. Commit documental: consultar git log -1.
