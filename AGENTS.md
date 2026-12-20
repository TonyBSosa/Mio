# MIO-DEV: instrucciones permanentes

## Contexto y alcance
Al comenzar, leer PROJECT-STATUS.md, comprobar raíz/rama/HEAD y git status.
El saneamiento puede ejecutarse en mio-saneamiento o en worktrees independientes
autorizados nominalmente para estabilización, creados desde una referencia aprobada
de origin/develop. Se autoriza TonyBSosa/mio-estabilizacion en
C:/Users/Tony_/orca/workspaces/MIO/mio-estabilizacion para E0 y E1.1 (H1).
Cada worktree conserva configuración privada propia y las guardas DEV vigentes.
No desarrollar directamente en develop ni main. Solo una instancia DEV y un runner
de integración pueden utilizar los puertos compartidos del host. Preservar MIO-DEV,
Antigravity, los demás worktrees y las POC. No usar el checkout principal.
No iniciar otro incremento por inferencia. Consultar informes históricos
solo para resolver una pregunta concreta; docs/arquitectura.md describe la base,
PROJECT-STATUS.md registra el estado actual.

## División de responsabilidades
Codex: lógica, arquitectura, backend, integraciones, seguridad y pruebas. No realizar
rediseños visuales, cambios de estilo ni decisiones de presentación del frontend.
Antigravity: diseño visual, UX/UI y presentación del frontend Angular.
UX-BACKLOG.md recoge mejoras pendientes y contratos funcionales que deben respetarse.
Si una mejora UX necesita API, reglas, datos, permisos o comportamiento nuevo, documentar
la dependencia y coordinar con Codex antes de implementarla; Antigravity no sustituye
validaciones del servidor. Codex entrega contratos y pruebas; Antigravity implementa
presentación y ambos verifican los consumidores afectados. No ampliar alcance por inferencia.

## Arquitectura y reutilización
Decisión Fase I (19/12/2026): el docente acepta MongoDB/Mongoose sin exigir motor
relacional. Mantener el modelo actual; no crear colecciones ni separar documentos
embebidos solo para alcanzar cuotas académicas. Documentar conteos reales,
clasificación y límites; no declarar acreditado el mínimo de 20 por inferencia.
Referencia actual: docs/MODELO-DATOS-ACTUAL.md.

Frontend Angular 21/TypeScript: frontend/src/app/pages, shared y servicios HTTP.
Backend Node/Express: rutas/controladores/middlewares -> servicios de negocio ->
repositorios/modelos Mongoose. MongoDB conserva datos; Socket.IO actualiza LIVE.
Reutilizar servicios de inventario, reservas, solicitudes, carrito, pedidos y
comprobantes; no duplicar validaciones ni introducir capas por conveniencia.
La API valida propiedad, roles, precios, estados e idempotencia; la interfaz
no es autoridad. Mantener DTO públicos sanitizados y salas privadas aisladas.

## Seguridad y aislamiento DEV
Usar scripts dev:* de la raíz; nunca el arranque normal del backend en este
worktree. Fixtures y MongoDB DEV aislados; no conectar producción, proveedores
reales, túneles ni datos privados sin autorización específica. No imprimir
secretos ni incluirlos en documentos, URLs, Git, logs o índices.
Feature flags apagados por defecto; habilitación temporal de demo no autoriza
producción. Usuario/handle, WhatsApp o folio no prueban titularidad.
No instalar herramientas, actualizar dependencias ni activar OAuth implícitamente.
Excepción explícita 7.6: Login Kit Sandbox autorizado con perfil privado temporal
.local/tiktok-sandbox.env (8 horas), separado de .env.dev. dev:oauth:prepare reutiliza
solo las claves/configuración de la POC en lectura; requiere confirmar Target User
y Full Capture OFF. Nunca copiar secretos al chat. El supervisor abre ngrok solo
hacia 127.0.0.1:3009: salud e inicio/callback OAuth; API 3007, Angular 4207, control,
MongoDB, simuladores y administración quedan fuera. dev:stop cierra su túnel.
Sin perfil vigente no se abre gateway; dev:oauth:off y reinicio lo deshabilitan.
LIVE real y vinculación Webcast no están autorizados en 7.6. Los desafíos son
contratos internos sin rutas ni verificador de eventos instalado.
7.7: Tokio @tokioapp/connector 0.2.2 fue autorizado e instalado exactamente con lockfile
avisos en backend/licenses. No actualizar dependencias implícitamente. Captura externa
sigue bloqueada mientras no exista vía de acceso permitida; el uso académico no la suple.
El perfil privado dev:demo:academic habilita ocho horas solo eventos CONTROLADOS y
BUYER_LINKING_MODE experimental, manteniendo .env.dev apagado. Su namespace separado
no acredita sujetos Webcast reales. Desafíos requieren sesión OAuth vigente; handle
solo es una pista de candidato. No usar asociación manual de fixtures para demostrarlo.
7.7.1: Cabina configura aceptación manual/automática y reclamación independiente
12/24/48h. No cambiar reservas previas ni liberar stock por vencer reclamación.
Username OAuth automático localiza solo candidatos PROVISIONALES, nunca propiedad.
No aceptar usernames escritos por comprador. Reutilizar únicamente asociaciones estables
verificadas; revisión asistida requiere evidencia independiente y guardas de identidad.
Cobro tradicional es registro fuera de MIO, no pago ejecutado ni prueba de identidad.
La propuesta remota exige aprobación explícita del cambio concreto de upstream;
no quitar filtros loopback ni exponer API general para habilitar al invitado.

7.8: User._id es permanente. roles ausente hereda rol; rol persistido es histórico,
no el modo activo. Sesion.activeRole proyecta req.usuario.rol sin guardar ese documento.
Consultar capacidades persistentes con accountRoles.roleFilter/hasRole; autorizar
acciones con el rol activo y propiedad. Autoservicio solo cliente/vendedor con
consentimiento y reautenticación; admin nunca se obtiene así. Vincular TikTok exige
sesión local, contraseña vigente y autorización explícita; callback solo prepara,
complete consume ambas pruebas y revalida misma cuenta/sesión dentro de transacción.
No fusionar sujetos ajenos/revocados ni usar username como titularidad. Sesiones OAuth
históricas sin authenticatedAt requieren nuevo login para habilitar un rol adicional.

Decisión comercial temporal (03/12/2026): ACCOUNT_ROLE_SWITCHING_ENABLED está
apagado por defecto y controla exclusivamente autoservicio multirrol y sus accesos.
No ligarlo a flags experimentales. Conservar User._id, rol histórico, roles,
Sesion.activeRole y vínculos. Antes de desactivar en otro entorno, comprobar cuentas
multirrol y detener si se perdería acceso a un espacio; nunca reasignar roles por
inferencia. Reactivación requiere decisión explícita; ver docs/integracion/ROLES-COMERCIAL.md.

## Localización y Graphify
1. Leer contexto compacto y objetivo; localizar símbolos con rg acotado por ruta.
2. Consultar dependencias con Graphify; verificar referencias contra código.
3. Abrir/modificar solo archivos pertinentes y sus consumidores/contratos.
El índice es local e ignorado por Git. .graphifyignore aplica antes de indexar.
No indexar node_modules, dist, .env, credenciales, .local, bases de datos, logs,
comprobantes almacenados ni datos privados. Solo código estructural; documentos
se leen selectivamente. No usar indexación semántica/IA sin estimar consumo.
Desde la raíz real (PowerShell):
    graphify extract . --code-only --no-gitignore --no-dedup --max-workers 2
La regla heredada "." fue retirada en la candidata. --no-gitignore mantiene
.graphifyignore activo. No usar --global. Comprobar raíz registrada, hashes del
manifiesto y consultas como graphify explain "expressApp"; query debe llevar
--budget 1200. Un grafo sin coincidencias no demuestra ausencia: recurrir a rg.
No cargar graph.json o informes completos en el contexto.

## Pruebas
Primero pruebas dirigidas por archivo/símbolo y consumidores afectados:
desde backend, node --test test/<archivo>.test.js;
Angular: npm --prefix frontend test -- --watch=false --include=<ruta.spec.ts>.
Confirmar soporte del filtro con el runner local. Pruebas Mongo necesitan sus
wrappers/entorno aislado: no improvisar URIs ni confundir omitidas con aprobadas.
Después de cambios funcionales: npm run dev:test y smoke pertinente (vitrina:
npm run dev:smoke:vitrina). La regresión final no se sustituye por pruebas dirigidas.
Para documentación/exclusiones, verificar diff, enlaces, índice y consultas;
no arrancar servicios ni modificar fixtures innecesariamente.

## Git y cierre
Publicación TK-02 autorizada (20/12/2026): revisar/integrar contra main vigente,
preservar ancestros de main/develop, validar localmente y en CI y publicar en los
servicios Render existentes solo sin bloqueos. Usar worktree independiente
tk-02-integracion; no reescribir referencias ni incorporar cambios ajenos.
No cambiar detector, flags, credenciales/permisos ni reparar históricos. Diagnóstico
remoto pendiente se conserva; decisión de riesgo documentada en docs/TK-02-PUBLICACION.md.
Cierre ejecutado: PR #33, SHA funcional a667b80 en main/develop y API/web Render.
La autorización no habilita cambios del detector, reparación histórica ni otro incremento.

TK-02 (20/12/2026): estabilización local autorizada en codex/tk-02, worktree
D:/VANGUARDIA/MIO/.worktrees/tk-02, desde origin/develop 51cabbe. Conservar la
clasificación de origen LIVE al confirmar aunque comercio esté habilitado.
Etiqueta neutral no sustituye username observado, sujeto estable ni titularidad.
Trazas LIVE usan correlación aleatoria, etapas/resultados cerrados y ningún dato
de chat/identidad/negocio o excepción cruda. Solo commit acredita éxito; resultado
de commit desconocido no se anuncia como rollback. Detector sin cambios hasta
evidencia de LIVE real. Diagnóstico remoto de históricos pendiente por decisión
del responsable; sin más intentos, cambios de credenciales/permisos ni reparación.
La restricción inicial de merge/push/despliegue fue levantada exclusivamente por
la autorización de publicación del 20/12/2026 descrita arriba.

Integración LIVE/reservas (06/12/2026): el responsable validó captura real desde
Render y autorizó integrarla/publicarla exclusivamente en origin/codex/tk-01.
TIKTOK_LIVE_RESERVATIONS_ENABLED apagado por defecto habilita la captura comercial
solo dentro de render-sandbox/mio_staging con observación y acceso confirmados.
Reutilizar detección, transacciones de inventario/reservas y desafíos existentes.
La cabina configura catálogo/código solo/aceptación; ninguna ruta acepta handle,
emisor o evento del navegador. Simulación/inyección y loopback DEV no se amplían.
La reserva sin cuenta conserva emisor estable; OAuth + desafío de un solo uso,
misma sala actual y sesión vigente acredita control, incluso para historial del
mismo sujeto. Username nunca acredita propiedad. Pagos/comprobantes/carrito de
escritura siguen sus políticas anteriores; este flag no los habilita. Esta
excepción sustituye únicamente la prohibición anterior de reservas por chat.
Guía vigente: docs/TK-LIVE-OBSERVACION.md.

Observación LIVE real (05/12/2026): autorizada exclusivamente para vendedores con
sesión TikTok e identidad verificada de la misma cuenta/aplicación. Backend resuelve
ID y username; sin lista ni plazo individual en Render. Flag
TIKTOK_LIVE_OBSERVATION_ENABLED apagado por defecto y consentimiento explícito.
Si falta username, user.info.profile usa OAuth existente, mismo sujeto y dos pruebas;
nunca crear/reasignar vínculos ni aceptar handle desde el cliente. Reutilizar Tokio
0.2.2 MIT y cabina/transporte existentes; Render expone solo lectura/conexión/cierre
autenticados, sin simulación, desafíos, configuración comercial ni reservas por chat.
Las guardas loopback DEV permanecen. Una instancia/proceso API, memoria acotada,
sin nuevas bases/servicios. Mantener experimentos apagados. Configuración/prueba:
docs/TK-LIVE-OBSERVACION.md. No inferir permiso Webcast del login OAuth.

TK-01: conservar el perfil local existente; recorrido ngrok suspendido. Beta usa
los servicios HTTPS existentes de Render, MIO_BETA_PROFILE=render-sandbox y solo
mio_prod_v2, con host Atlas comprobado. COMMERCE_ENABLED=false, experimentos y
multirrol apagados son obligatorios. Sandbox exige confirmaciones y vigencia
explícita máxima de ocho horas; expirar deshabilita OAuth, no ADM/autenticación local.
No crear servicios ni publicar/desplegar sin autorización posterior. Guía operativa:
docs/PUBLICACION.md. No habilitar flags LIVE ni multirrol para el login.
Callback prepara; complete consume dos pruebas. Solo compradores separados;
vincular exige comprador local verificado, contraseña y consentimiento. No cambiar
reglas comerciales ni transferir identidades/reservas. Guía: docs/TK-01.md.

ADM-01: el CRUD administrativo anterior está retirado. Usar acciones con motivo,
sesión/rol admin revalidados y auditoría transaccional; proteger cuentas admin.
Las restricciones conservan referencias y no cancelan reservas ni liberan stock.
Los correos se ejecutan después del commit: aceptación no acredita entrega;
pendiente/desconocido no autoriza reenvío automático. Ver docs/ADM-01.md.

M10-C5: auditorías comercial, identidad y administrativa usan appendOnlyAudit
para impedir edición/borrado por ODM. Solo administración admite CAS de resultado
pendiente a terminal con detalle/fecha; nunca reescribir hechos o fotografías.
No usar la colección nativa para eludir esa guarda en servicios de aplicación.
La protección no sustituye privilegios Mongo. C6 ensaya restauración del formato 2
solo con un paquete sintético y réplica propietaria: backup-v2-drill no admite
argumentos, paquetes o claves reales. Su namespace local mio_staging no es Atlas.
No convertir ese harness en un restaurador operativo ni relajar configuration
del respaldo programado por inferencia. Nube y recuperación de paquetes reales
siguen requiriendo un alcance concreto autorizado.

M10-C8: la presentación aprobada vive en frontend/public/presentacion-mio.html,
recurso estático sin sesión independiente de la SPA. Conservar bytes/diseño/contenido
y atributo -text; no formatear, externalizar imágenes o trasladarla a un componente.
El verificador dev:verify:presentation compara el hash aprobado. Preview --candidate-only
es QA loopback con API DEV propia, no un bundle ni autorización de despliegue.

No merge, push, despliegue ni cambios en main sin autorización. Conservar cambios
ajenos. Commits acotados y explícitos; documentación/metodología separadas de 7.5.
Excluir índices/cachés de Git incluso si antes estaban rastreados.
Al cerrar cada incremento actualizar PROJECT-STATUS.md (máximo 600 palabras) y
estas instrucciones si cambian prácticas permanentes; registrar base funcional,
resultados/omisiones, pendientes y siguiente paso autorizado. Evitar autorreferencia
de hash: el commit documental se obtiene con git log -1.
Registrar consumo real cuando esté disponible: entrada/salida/cache, llamadas,
archivos abiertos y tiempo de localización; sin métricas, escribir N/D.

## Base de desarrollo tras publicación aprobada
Las skills design-taste-frontend, frontend-ui-engineering y web-design-guidelines se conservan solo locales e ignoradas; no forzar su alta en Git sin acreditar derechos. La base saneada fue publicada por autorización explícita como origin/develop; crear trabajo nuevo de Codex y Antigravity desde esa referencia. No fusionar ramas antiguas: trasladar solo cambios aprobados mediante cherry-pick auditado, revisar ancestros y ejecutar validaciones pertinentes. Producción y main siguen independientes.

Pruebas de guardas DEV: crear fixtures de checkout explícitos (.git archivo/directorio/ausente), sin depender del Git o rutas privadas del host. No heredar credenciales del entorno en subprocesos de pruebas de arranque; verificar rechazo antes de cargar proveedores/aplicación/DB.

Respaldos reales M9: scripts/backup es un mecanismo separado de scripts/dev/backup.cjs.
Mantener las guardas sintéticas; solo lecturas de mio_staging y Storage privado.
Retención limitada a paquetes propios cifrados; nunca eliminar datos fuente ni afirmar
sincronización remota a partir de una lectura de caché de Google Drive Desktop.
