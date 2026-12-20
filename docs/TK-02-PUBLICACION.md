# TK-02 — integración, evaluación de riesgo y publicación

Autorización del responsable: cierre TK-02, integración con la rama principal
vigente, validación posterior/CI y publicación Render si no se identifican bloqueos.
Sin cambiar detector ni reparar históricos automáticamente.

## Compatibilidad y preservación

Referencias remotas comprobadas el 20/12/2026: main `980360a`, develop `51cabbe`.
Ambas tienen el mismo árbol; main conserva la historia del merge M10. El trabajo
se preparó desde origin/develop en el worktree independiente
`D:/VANGUARDIA/MIO/.worktrees/tk-02-integracion`, rama `codex/tk-02-integracion`.
Se avanzó localmente a main sin reescribir historia y se fusionó TK-02 aprobada
`ed0cf63`, conservando sus dos commits.

Merge local `e9f7ef2633457a0afe5349c4099c5ff0f13a4d24`, padres main `980360a` y
TK-02 `ed0cf63`; sin conflictos. Su árbol es idéntico al de TK-02 aprobada.
No se incorporaron otras ramas antiguas ni cambios ajenos del checkout principal.

El diff contiene los 20 archivos aprobados y la documentación de esta publicación.
Detector, modelos/índices, arranque, filtros de históricos, dependencias/lockfiles
y presentación aprobada permanecen iguales a main. Contrato Angular compatible:
`processingTraceId` es opcional y solo se añade a la fila privada del comentario.
No se requiere migración, servicio, colección o variable nuevos.

## Decisión sobre reservas históricas

El número remoto de reservas con clasificación dañada sigue desconocido. Los
intentos previos no conectaron y el responsable dejó el diagnóstico pendiente.
No se reintenta, no se presume cero y no se cambian credenciales o permisos.

Un histórico `live-beta-v1/esPrueba=false` puede quedar fuera del carrito y del
vencimiento y continuar bloqueando su pieza. Es un riesgo operativo preexistente.
La nueva versión no modifica esos filtros ni esos documentos: solo conserva la
marca de las confirmaciones nuevas válidas. El ejecutor de conteos no está montado
en la aplicación ni se ejecuta durante el despliegue. El arranque no añade índices.

Conclusión: el pendiente **no bloquea esta publicación preventiva**, pues no se
añaden escrituras/reclasificaciones sobre históricos y se evita crear más casos.
Sí impide declarar saneados el inventario y el historial antiguos. No se considera
resuelta esa incidencia ni se amplía el alcance de `managed` para ocultarla.

Para resolverla posteriormente: obtener acceso confirmado de lectura a mio_staging,
ejecutar el diagnóstico de conteos, revisar candidatos y sus referencias/pedidos,
y presentar una reparación concreta, respaldada y aprobada aparte. No liberar stock
por inferencia ni convertir candidatos automáticamente en reservas válidas.

## Validación posterior al merge

`npm run dev:test` aprobado sobre `e9f7ef2`: 194 unitarias backend, 94 del grupo
Mongo transaccional, 177 internas de reservas, 28 credenciales y 272 Angular;
cero fallos/omisiones. No sumar wrappers y pruebas anidadas. Build correcto con
los 11 avisos CSS previos. Las nueve unitarias nuevas también se ejecutaron
dirigidamente. Proveedores simulados y Mongo local aislado, con configuración
privada propia y sin instalar/actualizar paquetes.

Los smokes, CI y despliegues se registran en el cierre de esta publicación y en
`docs/integracion/tk02-integracion.json`. No se atribuye cobertura Mongo al CI
si el runner remoto omite sus pruebas por no disponer de sus wrappers/entorno.

## Plan de publicación y rollback

Render comprobado en lectura: API `mio-api`, web `mio-web`, ambos desde develop y
sirviendo `51cabbe`, Auto-Deploy Off. Comandos existentes: API `npm ci`/`npm start`;
web `npm ci && npm run build:deploy`. No se cambian configuración, flags o destinos.
API no tiene pre-deploy de migraciones configurado.

La rama candidata se publica para CI, con PR inicialmente borrador a main. Solo
con validaciones satisfactorias se integra y avanza develop sin force ni pérdida
de ancestros. Se comprueba CI del SHA integrado antes de desplegar manualmente API
y después web. Si cambia una referencia remota durante el proceso, se reevalúa
compatibilidad; no se sobrescribe.

Baseline de rollback: par API/web `51cabbe`, sin rollback de datos. Volver a esa
versión reintroduce el defecto que TK-02 previene; no hacerlo como reparación de
históricos. Ante un fallo de publicación, conservar evidencias y verificar el
estado efectivo antes de repetir acciones. No modificar permisos o flags para
forzar un arranque fallido.

## Consultar las trazas en el LIVE

En Render, mio-api → Logs, filtrar `live_processing`. Obtener el
`processingTraceId` del comentario de prueba en los frames/respuestas privados de
cabina y filtrar ese mismo valor como `requestId`. Revisar `etapa`, `intento`,
`resultado`, `falloEn` y `codigo`. `tentative` no acredita reserva persistida;
`live_commit/confirmed` sí. `live_transaction_unknown` exige verificar estado,
sin anunciar rollback ni repetir a ciegas.

No registrar texto, usernames, IDs Webcast/negocio, credenciales ni errores crudos.
El [protocolo existente](TK-02-LIVE-PROTOCOLO.md) conserva sus casos y reglas de
detección. El despliegue y la salud no acreditan por sí solos una reserva desde
TikTok real: ese ensayo se registra por separado con los participantes.
