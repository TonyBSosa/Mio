# Bitácora — semana 10: cierre en preparación

19/12/2026; actualización C8 con evidencias 20/12 UTC. Cubre M10-C1/C2 aprobados,
C5 local, C6 documental e integración del HTML C7 aprobado mediante C8;
no declara terminado el módulo completo.

## Decisiones del responsable

- El docente acepta MongoDB; mantener MongoDB/Mongoose y el modelo actual.
- No crear colecciones por cuota ni implementar las seis entidades propuestas.
- C1 consolida archivos; C2 justifica entidades/embebidos, verifica integridad,
  actualiza el exportador y documenta oportunidades sin implementarlas por inferencia.
- Sin autorización de commit, merge, push, despliegue o cambios de producción.
- Cierre C1/C2 aprobado; C3/C4 cancelados. C5 autorizado para verificar en DEV
  y corregir únicamente defectos confirmados, conservando el modelo actual.

## Trabajo realizado

Candidata codex/m10-cierre desde develop 1602ee7. Se recuperan exportador, pruebas,
aislamiento beta y antecedentes de semana 8 de main, preservando privacidad,
consumidores y checkout principal. [Trazabilidad](../M10-CONSOLIDACION.md).

El [modelo actual](../MODELO-DATOS-ACTUAL.md) distingue 22 esquemas: 14 entidades
comerciales conservadoras, tres auxiliares y cinco de autenticación. Justifica
embebidos sin contarlos como colecciones independientes.

El exportador describe vínculos ya utilizados y agrega conteos de tipo/destino/
propiedad, comparación de índices y presencia de validadores. No modifica datos,
modelos o índices ni devuelve ejemplos privados. Snapshot anterior preservado;
rechazo de sobrescritura comprobado.

## Evidencia y límites

Resultados en [m10-c1-c2.json](../integracion/m10-c1-c2.json). El primer build falló
por acceso del sandbox a dependencias existentes; repetición con acceso aprobado
pasó sin cambios de código o presupuestos, con 11 avisos CSS. La regresión final
y sus conteos se registran separados del primer intento.

Smoke general 8/8; vitrina 13/13 con demo SIMULADA, fixtures privados, Mongo propio
y HTTP loopback. Esa vinculación ficticia no acredita OAuth/Webcast o titularidad
externa real. Demo apagada y DEV detenido después de la captura.

Export DEV: 17 colecciones no AUTH; 14 de negocio conservadoras; 63 relaciones
descritas, 32 entre colecciones exportadas; 77 referencias presentes en 37 relaciones.
Cero tipos inválidos, destinos ausentes, otra tienda o índices declarados faltantes.
Cinco colecciones vacías no acreditan recorridos. Sin Atlas, proveedores reales,
pruebas físicas de teléfono o nuevas comprobaciones productivas.

## Uso de IA y autoría

Tony eligió mantener el modelo y rechazó ampliaciones para completar entidades.
Codex inspeccionó ramas/código/grafo, redactó documentación, recuperó archivos,
modificó exportador/pruebas y ejecutó verificaciones. Se descartó fabricar
entidades, cambiar el motor, contar autenticación como negocio o presentar
fixtures como identidad real. Sin commits nuevos: registrar los SHA reales
si se autorizan posteriormente. No se responde el reto evaluado individual.

## M10-C5: verificaciones y correcciones confirmadas

Se reprodujo modificación/borrado de bitácoras por Mongoose, incluida edición de
fotografías administrativas. Cuatro casos fallaron antes; el wrapper pasó 21/21
tras añadir un hook común a tres modelos existentes. Conserva cierre administrativo
pendiente a terminal mediante CAS; no protege escrituras de un operador Mongo.
También se corrigió la limpieza de sesiones del smoke cuando falta su LIVE fixture:
la repetición del fallo deja cero sesiones nuevas. No cambia reglas comerciales.

F1–F6 pasaron HTTP con Mongo real y proveedores simulados, incluyendo autorización,
stock, precio, idempotencia, comprobante privado, vencimiento real/renovación,
entrega y conciliación de CSV. La prueba de notificación usa productor/worker con
envío simulado; no acredita correo real ni bandeja. El primer F6 usó un filtro LIVE
incorrecto para vitrina local: se corrigió el smoke, conservando el primer resultado.
No se presenta esa corrección como defecto del producto.

Regresión final: 185 unitarias, 94 wrappers Mongo, 167 internas de reservas,
28 credenciales y 272 Angular, cero fallos/omisiones; build con 11 avisos CSS.
Dirigidas 29/29; smoke general 8/8, vitrina 13/13. Sin recorrido completo de navegador.
Nuevo export: 205 referencias en 51 relaciones, sin tipos inválidos, destinos
ausentes, cruces de tienda o índices faltantes. Inventario/columnas/relaciones/
embebidos/índices iguales a C1/C2. Los hashes de tres modelos sí cambian por hooks.

El responsable autorizó descargar el ZIP portable oficial de Database Tools
100.20.1; se extrajo en .local sin instalador/PATH. Checksum contrastado con fuente
secundaria, no firma del fabricante. Restauración formato 1 en réplica desechable:
33 documentos, 70 índices, tres archivos y 12 checks API. La sonda técnica del
simulacro no es entidad de negocio. No se leyó producción, Atlas, Drive ni paquetes
reales. Restauración del formato 2 programado permanece no acreditada.

[Informe completo](../M10-C5-VERIFICACION.md),
[matriz](../M10-MATRIZ-CUMPLIMIENTO.md) y evidencia `docs/integracion/m10-c5-*`.
Se preservan export C1/C2 e históricos; db-export.json pasa a captura C5.
DEV detenido y demo apagada. C3/C4 cancelados, sin nuevas colecciones de aplicación,
campos, índices, dependencias o cambios visuales. La intervención de IA en C5 y sus
límites quedan documentados sin fabricar commits. Consumo: N/D.

## M10-C6: documentación y recuperación formato 2

Autorización expresa: README, manual por administrador/vendedor/comprador,
arquitectura/seguridad/permisos, evidencias, decisiones, bitácora, guion de cinco
minutos, recorrido de cuatro pasos, contenido de ocho secciones HTML y comprobación
del formato de respaldo programado en DEV. Sin funciones adicionales o despliegues.

Se actualizaron documentos para retirar instrucciones históricas incompatibles:
ADM-01 usa acciones/historial, no CRUD general; el rol activo viene de la sesión;
con carrito experimental apagado se consultan apartados locales desde Mi perfil.
El embudo existente acumula estados actuales, no conversiones cronológicas.

Navegación real de lectura con tres cuentas ficticias y cierre de sesión por rol:
ocho JPEG sin alterar y manifiesto con hashes. No se aplicaron restricciones,
compras, cobros o envíos reales para obtenerlos. No es un E2E de los seis flujos,
prueba física de PWA o producción. El responsable confirmó describir al cliente
como segmento objetivo, sin cliente formal acreditado; autor Tony Sosa.

Contenido de presentación preparado en ocho secciones, más de 700 palabras, tres
visuales locales, token y enlaces. No se maquetó/publicó HTML. Guion de 300 segundos
y cuatro pasos preparado, sin afirmar que ya se ensayó cronometrado.

Se añadió únicamente un harness de verificación DEV sin argumentos y su script
dev:backup:drill:v2. Usa real.run/dump originales, cliente Mongo propietario y
Storage simulado. Su namespace mio_staging pertenece a la réplica loopback desechable,
no a Atlas. Restaura formato 2 a una DB nueva mediante mongorestore: siete documentos,
70 índices, una imagen y BSON/referencias/totales iguales; valida fixtures con
Mongoose y rechaza corrupción, clave incorrecta y destino no vacío. El primer ensayo
se detuvo por ruta de imagen sin private/: se corrigió el fixture sin relajar la
guarda y se repitió completo. No se leyó configuración/paquetes reales o Drive.

Pruebas dirigidas de respaldo: 20/20, cero fallos/omisiones. La regresión C5 sigue
fechada como C5; no se repite por documentación/harness sin cambios funcionales de
aplicación. No se modificaron modelos, servicios, rutas, estilos, dependencias o
lockfiles en C6. DEV de capturas y réplica del simulacro detenidos; flags conservados.

Codex redactó, contrastó código/grafo, preparó harness y ejecutó verificaciones;
Tony decidió alcance/modelo/segmento y conserva revisión y sustentación. Sin fabricar
commits IA o actividad de Git. [Informe C6](../M10-C6-DOCUMENTACION.md),
[restauración](../RESPALDOS-RESTAURACION.md), [manual](../manual.md) y
[matriz](../M10-MATRIZ-CUMPLIMIENTO.md). Consumo: N/D.

## M10-C8: presentación integrada y candidata verificada

El responsable aprobó C7 y ordenó integrar el HTML sin alterar diseño/contenido,
habilitar su URL independiente, evitar duplicar UX/UI 04C.5, ejecutar regresión/
build/PWA y preparar candidata/plan sin push/merge/despliegue. Se copió el archivo
indicado a frontend/public/presentacion-mio.html; .gitattributes preserva sus bytes.
SHA256 origen/copia/build/GET: 115eb7081c22d99a6e82562c3afb6ac1ba0acf915fdf279efd669617a32a7872.

HTML: ocho apartados más portada, 1.150 palabras de main sin SVG, cuatro imágenes
embebidas y un diagrama inline, cero scripts/hojas/assets externos, token, autor,
segmento sin cliente formal y enlaces. Acceso sin sesión GET/HEAD 200 en DEV 4207
y build 4307; título/ancla/imágenes y consola comprobados en navegador. No se
publicó Internet ni se abrió túnel. Las URLs locales requieren DEV/preview activos.

UX/UI 04C.5 ya estaba integrado: original 7c7d9ab, traslado 38432cf ancestro,
patch-id idéntico y ocho archivos iguales. No se reaplicó la rama ni se rediseñó.

Nueva regresión completa: 185 unitarias, 94 wrappers Mongo, 167 internas de reservas,
28 credenciales, 272 Angular, cero fallos/omisiones. Build aprobado con 11 avisos
CSS existentes; dos pruebas del helper build PWA y smoke general 8/8 aprobados.
Proveedores simulados y réplicas propias. Informes históricos/C5/C6 preservados.

PWA: 62 recursos íntegros, manifest/iconos/apple-touch-icon y arranque prefetched,
API sin caché. Worker NORMAL con cliente en la versión compilada actual. Se detuvo
solo el preview manteniendo API saludable: shell en caché y pantalla sin controles
comerciales. Tras reiniciar y pulsar Reintentar, regresó la consulta. No se confunde
esa indisponibilidad con modo avión, instalación física o HTTPS productivo.

Se añadió verificador del artefacto y modo candidate-only al QA existente, sin
funciones comerciales, paquetes, modelos o cambios de estilos. C8 documenta candidata
local, plan de aprobación/despliegue/rollback y matriz actualizada. Sin commits,
pushes, merges, etiquetas, cambios de configuración productiva o despliegues.
DEV/preview detenidos al cierre; flags anteriores conservados.

[Informe C8](../M10-C8-VERIFICACION.md), [plan](../M10-C8-DESPLIEGUE-ROLLBACK.md),
[candidata](../integracion/m10-c8-candidata.json) y
[matriz](../M10-MATRIZ-CUMPLIMIENTO.md). C7 visual fue preparado por Antigravity y
aprobado por Tony; Codex preservó sus bytes, integró y verificó. Sin fabricar
actividad o acreditación. Consumo: N/D.

## M10-C9: rama publicada, CI y despliegue preparado

C8 aprobado; el responsable autorizó crear commits, publicar codex/m10-cierre y
comprobar CI. Merge y despliegue productivo requieren aprobación posterior.
Se verificaron por hash los 89 archivos del manifiesto aprobado y se revisaron
patrones de credenciales sin hallazgos; no se incorporan perfiles/herramientas/logs.

Commits reales 6bd3665 (inmutabilidad ODM con CAS administrativo) y 34a5cb2
(herramientas/HTML aprobado), asistidos por Codex. Se aceptan la corrección confirmada
y reutilización del modelo; se rechazan colecciones artificiales y afirmaciones
de protección contra el operador Mongo. Los commits documentales conservan toda
la evidencia aprobada, incluidos manifiesto y cierre C8. No se fabricó historia.

Rama publicada sin force, [PR #32](https://github.com/TonyBSosa/Mio/pull/32)
borrador a develop, sin conflictos observados. En 2d2c3bb ambos CI push/PR pasan:
203 backend aprobadas/24 omitidas/cero fallos, 272 Angular y build con 11 avisos
CSS. Artefacto Linux con SHA256 HTML idéntico. No se confunden las omitidas Mongo
con integración aprobada; C8 conserva la regresión local completa.

Panel Render leído con sesión existente: API y web Live 35f0981, Auto-Deploy y
PR Previews Off. Se registraron IDs/ajustes de build para rollback sin guardar
configuración o desplegar. Solo tres banderas no secretas revisadas: comercio y
correo de reservas true, perfil render-sandbox; se ocultaron de nuevo. No se
leyeron claves/URIs. develop sin protección configurada; no se alteró su política.

[Plan C9](../M10-C9-PUBLICACION.md): aprobación, integrar PR conservando commits,
verificar árbol/CI y baseline, desplegar API y después web. Rollback al par Live
35f0981 sin restaurar DB; revertir API retira la guarda C5 y requiere documentarlo.
Cuentas ficticias, seis flujos, cuatro URLs y matriz de producción siguen
condicionados al despliegue autorizado. No hay evidencia productiva nueva de la
candidata ni etiqueta/release nueva. Consumo real: N/D.

## Publicación del ajuste de reserva y presentación — 20/12/2026

El responsable solicitó la tarjeta según imagen y retirar el paréntesis de la
fila Base de datos, con autorización expresa de producción. Worktree propio desde
develop 0ab5834; preservados checkout principal, otros trabajos y TK-02/TK-03.
Cambios solo de presentación: cabecera/importe, bloque de comprobante y vencimiento,
acciones al pie y adaptación de ancho. Condiciones de cobro y servidor conservadas.
El cobro externo de vitrina no se habilita por este cambio visual.

278 Angular aprobadas, cuatro casos DOM nuevos. El primer build excedió el límite
CSS de Pedidos; se consolidaron estilos en el bloque compartido existente sin
aumentar presupuestos. Build final correcto con 11 avisos previos; revisión visual
del DOM Angular ficticio en Chrome, escritorio y zoom 400%, sin afirmar móvil físico.

PR #36 integrado como e62301e con árbol idéntico y CI aprobado: 213 backend
aprobadas/25 omitidas, 278 Angular y build. Publicación manual solo web,
dep-dcjtj84s728c739ibhpg, Live observado. API/configuración/flags/DB conservados.
Rollback web anterior b00741f / dep-dcjt29k0916s73bvlj00 disponible, no ejecutado.

HTTPS: presentación 200 y bytes exactos, «MongoDB y Mongoose.» observado en Chrome,
ocho secciones/1.142 palabras/cuatro imágenes/SVG/cero externos. 62 recursos PWA
verificados y CSS/JS nuevos presentes. Inicio/login/dashboard documentos 200 y
salud API 200/ok; no acredita recorridos privados o seis flujos. Matriz actualizada
solo en lo comprobado. [Evidencia](../integracion/ui-reserva-presentacion.json).
Mínimo 20 NO ACREDITADO y demás salvedades preservados. DEV detenido; consumo N/D.

## Pendientes

Mínimo de 20 no acreditado: presentar modelo real y justificación sin falsear conteos.
Manual/materiales preparados y HTML C7 integrado; restan revisión y publicación autorizada,
demo productiva autorizada con cuentas ficticias, ensayo físico PWA y medición
del historial/etiqueta semana-10; CI de rama aprobado con su alcance.
Formato 2 sintético comprobado; procedimiento operativo,
paquetes reales y sincronización remota siguen pendientes. Las oportunidades de
integridad no amplían automáticamente el alcance. Consumo: N/D.
