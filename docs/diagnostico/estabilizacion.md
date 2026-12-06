# Continuidad de estabilización MIO

## Base y decisiones

Base funcional: bf262dee7bf68fadb1398336a7609da18accab2c, igual a origin/develop
en la auditoría. Worktree autorizado nominalmente:
`C:/Users/Tony_/orca/workspaces/MIO/mio-estabilizacion`, rama
`TonyBSosa/mio-estabilizacion`. No desarrollar directamente en develop/main.
Otros worktrees, incluido codex/dev-local-mailbox, quedan fuera del alcance.
Autorizados E0 y E1.1/H1; no H2 ni otros incrementos. Sin push, merge, despliegue,
producción, AWS ni proveedores reales. No iniciar agentes en este alcance.
Política general: máximo dos agentes, una implementación y un runner DEV a la vez.
Antigravity conserva presentación; Codex lógica, seguridad y pruebas.

## Estado de cierre E0 / E1.1

E0: enmienda aplicada; configuración privada creada con `npm.cmd run dev:setup`.
Validación mediante `config.load()` aprobada sin imprimir valores privados.
`.env.dev` y `.local/installation.json` ignorados por Git. No se copiaron secretos.
Node v24.14.0 y binario MongoDB configurado presentes.
El usuario autorizó ambos npm ci previa revisión de scripts. Se descargaron paquetes
con --ignore-scripts y se revisaron hooks nativos (esbuild, parcel/watcher,
lmdb/msgpackr-extract; fsevents no aplica a Windows). Después se ejecutaron ambos
npm ci con scripts; lockfiles sin cambios. Sin enlaces a otros worktrees.
La caché npm requirió permiso de ejecución fuera del sandbox por EPERM inicial.
El bloqueo de puertos quedó resuelto por el usuario: la instancia propietaria en
pruebas-manuales-7-8/MIO se detuvo desde su entorno. Se comprobaron puertos libres
y se inició únicamente este DEV. No se intervino otro worktree.
E1.1 implementado, smoke HTTP 11/11 aprobado, incluido login con contraseña nueva
y rechazo de contraseña/sesión anteriores y enlaces usados. Usuario confirmó
aceptación manual de registro, correo, activación/login, recuperación, cambio de
clave y rechazo de reutilización/clave anterior. No se pidieron sus credenciales.
La aceptación final encontró y corrigió limpieza de capacidad en Windows: el
supervisor elimina solo el marcador propio tras terminar la API; prueba conserva
marcadores ajenos. Sin cambios en autenticación pública ni presentación Angular.
E2–E4 y H2–H10 no iniciados. Próximo paso: revisión y autorización explícita de
integración del commit local a develop. Sin autorización de push ni despliegue.
Dos pendientes de presentación registrados en UX-BACKLOG.md para Antigravity,
sin implementar: guía discreta/persistencia y diagnóstico previo de enlace de reset.

## Backlog compacto

| ID/prioridad/estado | Dependencia y aceptación | Responsable/razonamiento |
|---|---|---|
| H1 alta, aceptado | E0 + dependencias satisfechos; bandeja cumple contrato, smoke y aceptación manual | Codex; medio seguridad, bajo implementación |
| H2 alta, confirmado | Decisión futura de identidad; procedimiento de registro vencido preserva titularidad, sin borrado automático | Codex/proyecto; medio |
| H3 alta, límite confirmado | Entorno aislado; recorridos reservas/comprobantes acreditados, sin habilitar producción | Codex/QA; medio |
| H4 alta, pendiente confirmado | Regresión simulada; OAuth real exige autorización Sandbox separada; username nunca prueba propiedad | Codex; medio |
| H5 alta, riesgo | Wrappers Mongo; acreditar índices/transacciones y un ganador concurrente, rollback y aislamiento | Codex/QA; medio |
| H6 media, confirmado | Pruebas correo; documentar pérdida/saturación de cola volátil; outbox durable fuera de alcance | Codex; bajo |
| H7 media, confirmado | Pruebas reservas; reconciliación al consultar; ejecutor sin tráfico pendiente, no aprovisionar | Codex; bajo |
| H8 media, confirmado | Estado vigente; reconciliar documentación histórica sin declarar regresiones inexistentes | Codex; bajo |
| H9 media, pendiente confirmado | UX-BACKLOG.md; separar dependencias futuras de defectos, sin implementarlas | Codex/Antigravity; bajo |
| H10 baja, deuda confirmada | Evidencia de bloqueo; evitar refactor transversal y rediseño; ocho avisos CSS heredados | Codex/Antigravity; bajo |

## Contrato aprobado E1.1

Reutilizar scripts/dev/adapters.cjs y api.cjs. Interceptar explícitamente verificación
y recuperación, solo destinatarios @mio-dev.invalid. Registros normalizados con ID,
tipo, destinatario, emisión, vencimiento y token sintético; máximo 100 en memoria.
Página HTML funcional mínima en wrapper DEV, sin Angular nuevo ni dependencias.
Construir enlaces solo contra APP_URL local validado, token en fragmento.
Acceso por capacidad efímera privada independiente de JWT/control del supervisor;
loopback, Host exacto y rechazo de orígenes ajenos. Sin CORS abierto, SMTP,
persistencia de mensajes ni rutas en backend normal/gateway OAuth 3009.
No-store/no-referrer, HTML escapado, sin tokens en logs, reportes, chat o query strings.
Reinicio vacía mensajes e invalida acceso. La API de autenticación decide vigencia,
consumo y propiedad; no modificar sus contratos públicos ni implementar H2.

Aceptación: registro sintético -> verificación -> login; recuperación -> nueva clave
y rechazo de clave/sesión anteriores; enlace vencido/repetido rechazado; capacidad
ausente/incorrecta, Host/origen ajenos y gateway sin acceso; producción sin rutas;
reinicio invalida acceso y mensajes; ningún proveedor real ni secreto en evidencias.
Los fixtures pre-verificados sirven para recuperación/comercio, no para acreditar alta.

## Archivos y validación

Entradas: scripts/dev/{config,adapters,api,cli,seed,test}.cjs; package.json.
Consumidores: backend/src/services/{verificacionService,recuperacionService,correoService}.js.
Pruebas existentes: backend/test/{dev-environment,verificacion-correo,recuperacion-correo,
verificacion-mongo,recuperacion-mongo}.test.js y consumidores Angular de verificación.
Primero pruebas nuevas del adaptador/HTTP con reloj y tokens sintéticos deterministas;
después consumidores y `npm.cmd run dev:test`, runners secuenciales, sin omisiones
contadas como aprobadas. Investigar antes de repetir; detenerse tras dos correcciones fallidas.

Evidencia histórica, NO repetida: docs/integracion/tests-integracion-7.8.json:
250 registros Node, 128 Angular, cero fallos/omisiones, ocho avisos CSS; smoke vitrina
13/13 en smoke-vitrina-integracion-7.8.json, proveedores simulados.
Evidencia actual: setup y load aprobados; dependencias restauradas sin cambios de lockfiles.
Cinco pruebas específicas y 13 consumidoras aprobadas, cero omisiones. Primer fallo
HTTP fue del transporte fetch del fixture (Host explícito en puerto temporal): se
corrigió usando HTTP nativo, sin relajar guardas. Regresión inicial: backend completo
aprobado; Angular bloqueado por Access is denied del sandbox. Reejecución autorizada
fuera del sandbox aprobada: 255 registros Node, 128 Angular, cero fallos/omisiones,
build correcto con ocho avisos CSS heredados. Evidencia nueva:
docs/integracion/tests-estabilizacion-e1.1.json (base SHA corregido solo en esta copia;
árbol E1.1 previo al commit). Reportes históricos reescritos por el runner restaurados.
Smoke HTTP posteriormente aprobado (11/11); copia sanitizada de cierre en
docs/integracion/smoke-estabilizacion-e1.1.json. Seguridad HTTP/reinicio en
docs/integracion/security-estabilizacion-e1.1.json. No incluyen correos, tokens ni contraseñas.
Seguridad HTTP real: 14/14, incluida limpieza de archivo al detener, rotación de
capacidad, rechazo del acceso anterior y mensajes vacíos tras reinicio. La prueba
de reinicio usa conexiones nuevas: reutilizar conexiones anteriores causó ECONNRESET
en el diagnóstico, sin requerir cambios adicionales del producto. Los servicios
propios quedaron activos; la bandeja anterior necesita abrirse de nuevo con dev:mailbox.
La regresión final incluye la corrección Windows; no se acredita OAuth ni proveedores reales.
`npm` resolvió npm.ps1 bloqueado por política PowerShell; `npm.cmd` ejecutó setup
sin alterar esa política. No es un fallo de las guardas DEV.

## Aceptación manual desde PowerShell en la raíz autorizada

1. Con los puertos DEV libres por acción de su propietario, `npm.cmd run dev:start`
   y `npm.cmd run dev:status`. Si rechaza arranque, detener el recorrido sin eludir guardas.
2. `npm.cmd run dev:mailbox`: abre el navegador predeterminado sin imprimir capacidad.
3. En http://127.0.0.1:4207/register registrar una cuenta nueva @mio-dev.invalid,
   aceptar términos y conservar la contraseña solo localmente.
4. En bandeja pulsar Actualizar y Abrir enlace de verificación. Establecer contraseña
   definitiva e iniciar sesión. Reabrir enlace usado debe fallar.
5. Solicitar recuperación desde login con el mismo correo. Actualizar bandeja,
   abrir recuperación y establecer otra contraseña. La anterior debe rechazarse;
   el enlace usado no admite otro cambio.
6. Detener con `npm.cmd run dev:stop`; iniciar de nuevo. La pestaña anterior ya no
   accede: ejecutar otra vez `npm.cmd run dev:mailbox`. La bandeja queda vacía.
7. Al finalizar `npm.cmd run dev:stop`. No ejecutar dev:reset para este recorrido.

No abrir la bandeja por túnel ni compartir capturas con enlaces. Archivo privado
`.local/mailbox-access.json` solo contiene la capacidad de esta instancia; se elimina
al detener y se sustituye al arrancar. Modelo de confianza: cuenta local del sistema
operativo; no protege frente a procesos maliciosos del mismo usuario. Mensajes solo
en memoria; el smoke deja una cuenta sintética nueva en Mongo DEV, nunca real.

Comandos de pruebas: `node --test backend/test/dev-mailbox.test.js`;
`node --test backend/test/dev-environment.test.js backend/test/verificacion-correo.test.js backend/test/recuperacion-correo.test.js`;
`npm.cmd run dev:test`; con DEV activo `npm.cmd run dev:smoke:mailbox`.
La suite nueva se incluye automáticamente en el grupo unitario de dev:test.
Archivos nuevos: scripts/dev/{mailbox,open-mailbox,smoke-mailbox}.cjs y
backend/test/dev-mailbox.test.js; scripts de raíz dev:mailbox y dev:smoke:mailbox.
Métricas entrada/salida/cache, archivos abiertos y tiempo: N/D.
