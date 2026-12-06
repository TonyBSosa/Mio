# Publicar MIO: desarrollo local y produccion

## Observación LIVE sobre la versión Render validada (05/12/2026)

Para habilitar únicamente captura real en `codex/tk-01`, seguir
[TK-LIVE-OBSERVACION.md](TK-LIVE-OBSERVACION.md). Conservar las variables y destinos
ya validados; no repetir inicialización de bases ni sustituirlos por ejemplos
históricos de esta página. La observación usa un permiso independiente y mantiene
detección de compras y vinculación Webcast apagadas.

## Beta vigente — servicios existentes, pendiente de publicación autorizada (05/12/2026)

Esta sección sustituye las instrucciones históricas inferiores para la nueva versión. No usar main, crear servicios, resetear bases ni desplegar al configurar estas variables. Candidato único preparado localmente sobre develop 54041ac: mejoras comerciales de mio-saneamiento, ADM-01 con Antigravity y TK-01. No se modificó el worktree de origen. CI del candidato pendiente hasta autorizar su publicación; CI anterior de develop aprobada. No se disparó ningún despliegue.

Servicios que se reutilizan:

- Web: https://mio-web.onrender.com, raíz frontend, build `npm ci && npm run build:deploy`, publicación `dist/mio/browser`, rewrite `/*` → `/index.html`.
- API: https://mio-api-ahq2.onrender.com, raíz backend, build `npm ci`, start `npm start`, Node 24, health `/`, PORT suministrado por Render.
- Una sola instancia/proceso API. No hay ngrok ni gateway 3009 en Render. El OAuth comparte el puerto público de la API.

**Antes de cualquier push o cambio de Environment**, desactivar Auto-Deploy en ambos servicios existentes y confirmar su rama configurada. Guardar privadamente la configuración anterior para reversión, sin imprimirla. Los cambios de variables en Render pueden iniciar un despliegue al guardarse: preparar los valores y aplicarlos solo cuando se autorice la publicación. No subir ni cambiar main; posteriormente usar develop y el mismo SHA candidato para ambos servicios mediante despliegue manual.

### Variables definitivas

Solo backend; valores privados indicados entre corchetes se introducen en Environment, nunca en Git/Angular/chat:

```dotenv
NODE_ENV=production
MIO_BETA_PROFILE=render-sandbox
MIO_BETA_DB_HOST=[HOST_APROBADO.mongodb.net]
MONGO_URI=[URI_PRIVADA.mongodb.net/mio_prod_v2?retryWrites=true&w=majority]
JWT_SECRET=[SECRETO_NUEVO_ESTABLE_EXCLUSIVO_MINIMO_48_CARACTERES_SIN_ESPACIOS]
APP_URL=https://mio-web.onrender.com
CORS_ORIGINS=https://mio-web.onrender.com
TRUST_PROXY_HOPS=1
COMMERCE_ENABLED=false
ACCOUNT_ROLE_SWITCHING_ENABLED=false
RESERVAS_PRUEBA_HABILITADAS=false
LIVE_CAPTURE_MODE=off
LIVE_PURCHASE_DETECTION_ENABLED=false
BUYER_TIKTOK_LOGIN_ENABLED=false
BUYER_LINKING_MODE=off
BUYER_CART_ENABLED=false
LIVE_CATALOG_POLICY_ENABLED=false
EMAIL_PROVIDER=brevo
BREVO_API_KEY=[CLAVE_PRIVADA_EXISTENTE]
MAIL_FROM=[REMITENTE_VERIFICADO_EXISTENTE]
BREVO_CLICK_TRACKING_DISABLED=true
RECOVERY_TOKEN_TTL_MINUTES=30
EMAIL_VERIFICATION_TTL_HOURS=24
EMAIL_VERIFICATION_LEGACY_MODE=off
SUPABASE_URL=[URL_HTTPS_DEL_PROYECTO_EXISTENTE.supabase.co]
SUPABASE_SERVICE_ROLE_KEY=[CLAVE_PRIVADA_SOLO_SERVIDOR]
SUPABASE_COMPROBANTES_BUCKET=comprobantes-v2
TIKTOK_SANDBOX_LOGIN_ENABLED=true
TIKTOK_SANDBOX_CONFIRMED=true
TIKTOK_TARGET_USER_CONFIRMED=true
TIKTOK_CLIENT_KEY=[CLIENT_KEY_DEL_SANDBOX_EXISTENTE]
TIKTOK_CLIENT_SECRET=[SECRET_DEL_MISMO_SANDBOX]
TIKTOK_DEVELOPER_NAMESPACE=[NAMESPACE_ESTABLE_EXISTENTE_DE_LA_POC]
TIKTOK_REDIRECT_URI=https://mio-api-ahq2.onrender.com/auth/tiktok/callback
MIO_OAUTH_UNTIL=[EPOCH_EN_MILISEGUNDOS_HASTA_8_HORAS]
```

La URI debe ser mongodb+srv con usuario dedicado limitado a mio_prod_v2; nombre de base y host deben coincidir. No reutilizar por error la URI anterior. El perfil beta rechaza comercio true, multirrol/experimentos activos, otro host/base/origen o callback. No establecer MIO_DEV_PROFILE/MIO_STAGING_PROFILE ni copiar archivos .local a Render. SMTP_* no es necesario con Brevo. TRUST_PROXY_HOPS=1 corresponde al proxy previsto; acreditar la topología e IP efectiva, sin usar true indiscriminado.

Frontend, única variable de build:

```dotenv
PUBLIC_API_URL=https://mio-api-ahq2.onrender.com/api
```

La vigencia mantiene la guarda temporal del Sandbox. Generar el valor público de MIO_OAUTH_UNTIL justo antes de la prueba con `[DateTimeOffset]::UtcNow.AddHours(8).ToUnixTimeMilliseconds()` en PowerShell. No guardar ese número de ejemplo en documentación como fecha permanente. Al vencer, el botón y las operaciones OAuth quedan deshabilitados; ADM-01/login local siguen funcionando incluso si se reinicia la API. Renovar la fecha y reiniciar manualmente solo con autorización. Para apagar OAuth, TIKTOK_SANDBOX_LOGIN_ENABLED=false y reiniciar; no elimina usuarios/vínculos. Mantener buyer login experimental false siempre.

### Preparación manual estrictamente necesaria

1. **Atlas:** conservar intacta la base anterior. Crear/confirmar que mio_prod_v2 está vacía, con usuario propio y acceso de red para los rangos de salida del servicio Render existente. Si contiene documentos, detenerse: no vaciarla ni sustituirla. Reutilizar `backend/src/scripts/inicializarMongo.js` desde una sesión aislada con solo NODE_ENV=test, COMMERCE_ENABLED=false, MIO_DB_INIT_DATABASE=mio_prod_v2, MIO_DB_INIT_HOST=[host] y MIO_DB_INIT_URI=[URI privada de esa base]. No heredar MONGO_URI/JWT_SECRET ni variables de proveedores, pues el inicializador las rechaza. Ejecutar `node backend/src/scripts/inicializarMongo.js --initialize mio_prod_v2`. Exigir status PASSED y cleanup DELETED. Crea los 21 modelos/índices consolidados y prueba commit/rollback; no importa datos anteriores. No usar seed/reset/dropDatabase. No se ejecutó contra Atlas en esta tarea.
2. **Supabase:** en el proyecto existente crear únicamente el bucket `comprobantes-v2`, **privado**. No mover, limpiar ni cambiar el bucket anterior. La API ya comprueba privacidad antes de operar y usa URLs firmadas. No crear proyecto ni configurar Supabase Auth para TikTok.
3. **Brevo:** reutilizar la clave/remitente y los enlaces directos ya validados. BREVO_CLICK_TRACKING_DISABLED es una confirmación operativa, no cambia la cuenta Brevo. No tratar una aceptación HTTP como entrega ni reenviar automáticamente resultados administrativos ambiguos.
4. **TikTok:** en el Sandbox existente, Login Kit Web, scope user.info.basic, registrar exactamente `https://mio-api-ahq2.onrender.com/auth/tiktok/callback` (sin /api, query, fragmento o barra final). Añadir solo los Target Users autorizados y Apply changes; conservar la client key y namespace. No activar versión producción ni permisos LIVE. No se precisa ngrok.
5. **Publicación, únicamente después de autorización:** aplicar las variables anteriores, publicar el candidato de develop, comprobar CI de ese SHA y desplegar manualmente el mismo SHA en API y Web. No iniciar servicios web contra una base sin índices: el backend acredita transacciones e índices en lectura antes de escuchar. La base anterior queda almacenada, pero estas URLs pasan a usar mio_prod_v2. Preparar un administrador autorizado usando el createAdmin existente con las credenciales temporales ADMIN_NOMBRE/ADMIN_EMAIL/ADMIN_PASSWORD y MONGO_URI exclusivamente de mio_prod_v2; verificar su correo y retirar las variables administrativas después. No asignar admin mediante registro/CRUD. No hay administrador automático en una base vacía.
6. **Prueba prioritaria:** comprobar `/api/auth/tiktok/status` en la API y abrir `https://mio-web.onrender.com/login`. Aceptar términos, permitir popup y autorizar un Target User. Comprobar el nombre autorizado y `_id` en la respuesta propia `/api/auth/me`, cerrar sesión y repetir con el mismo sujeto: mismo `_id`, nueva sesión, sin duplicados. Un usuario ajeno al Sandbox o una autorización denegada no debe crear cuenta/sesión. No copiar tokens ni códigos OAuth a capturas/chat. Con un segundo Target User aún no registrado, probar vínculo desde `/cliente/tiktok` usando comprador local verificado, contraseña y consentimiento; después entrar por TikTok al mismo comprador. No vincular un sujeto previamente registrado a otra cuenta.

El comprador externo nuevo no recibe permisos comerciales adicionales. Vendedores y compradores siguen separados. COMMERCE_ENABLED=false conserva deshabilitadas confirmaciones/comprobantes y operaciones del comercio ampliado fuera de pruebas controladas. Su código se integra, pero no se habilita públicamente ni se amplía la elegibilidad de authenticationMode=external. El comercio original conserva sus permisos existentes; este flag no es un cierre general del sitio ni sustituye autorización.

Pendientes antes de habilitar comercio público: seguridad/mantenimiento documentados en docs/seguridad.md y los bloqueos comerciales existentes; aislamiento de comprobantes entre compradores contra API real; pruebas manuales restantes y correos ADM. Las pruebas automatizadas con Mongo sintético no acreditan OAuth/Brevo/Supabase reales. Render puede reiniciar la API; state OAuth y colas de correo son de memoria: reiniciar login si se corta el flujo, sin duplicar cuentas ni reenviar automáticamente correos ambiguos.

### Validación del candidato

Pruebas afectadas de configuración/proxy/OAuth/guardas, TK-01 y ADM con réplicas desechables; inicializador real local actualizado a 21 modelos por deseos; suites dirigidas de búsqueda, inventario/deseos y comercio. 106 Angular en 15 archivos y build:deploy aprobado con la URL pública real; 12 avisos de tamaño (uno inicial y 11 CSS), sin errores. Sin regresión completa, dependencias nuevas, proveedores reales o despliegue. CI remoto del candidato pendiente de autorización de publicación; la última CI de develop es la de 54041ac, aprobada. Consumo real: N/D.

## Instrucciones históricas (no aplicar a esta beta)

Preparacion local realizada; no se han creado servicios, publicado codigo ni migrado datos.

## 1. Cuentas y repositorio

Crear cuentas en https://render.com y https://www.mongodb.com/cloud/atlas usando GitHub si se desea.
Revisar los cambios locales antes de subirlos a GitHub: hay cambios previos a esta preparacion. No subir .env, credenciales, datos personales ni volcados de la base. Confirmar que el codigo que se desea publicar esta en main.

## 2. Base de produccion en Atlas

Crear un cluster Free, un usuario de base de datos exclusivo para MIO y una conexion para la base mio_prod. Mantener mio_dev o la base local actual para desarrollo; no cambiar el .env local a produccion.

Copiar la cadena desde Connect > Drivers y especificar /mio_prod antes de los parametros de consulta. Guardarla solo en las variables del backend en Render. En Network Access permitir las IP de salida del servicio Render (se muestran en su panel); elegir regiones cercanas entre ambos proveedores.

## 3. API en Render

Crear New > Web Service, conectar el repositorio y seleccionar:

| Campo | Valor |
|---|---|
| Branch | main |
| Root Directory | backend |
| Build Command | npm ci |
| Start Command | npm start |
| Instance Type | Free |
| Health Check Path | / |

Variables:

- NODE_ENV: production
- MONGO_URI: cadena de Atlas para mio_prod
- JWT_SECRET: secreto aleatorio exclusivo de produccion (usar Generate de Render si esta disponible)
- CORS_ORIGINS: URL HTTPS del frontend, sin barra final; completar cuando este creado

Render proporciona PORT. Copiar la URL asignada a la API. Abrirla y confirmar API MIO funcionando. El servidor espera la conexion a MongoDB antes de escuchar.

## 4. Angular en Render

Crear New > Static Site con el mismo repositorio:

| Campo | Valor |
|---|---|
| Branch | main |
| Root Directory | frontend |
| Build Command | npm ci && npm run build:deploy |
| Publish Directory | dist/mio/browser |

Agregar PUBLIC_API_URL con https://URL-REAL-DE-LA-API/api. Es una URL publica, nunca una credencial. El build:deploy exige HTTPS y genera la configuracion de Angular. npm run build sigue disponible para otros despliegues que sirvan /api en el mismo dominio.

En Redirects/Rewrites agregar Source /*, Destination /index.html, Action Rewrite para las rutas Angular.

Copiar la URL del sitio a CORS_ORIGINS en el backend y aplicar el cambio. Si se usan varios origenes, separarlos con comas. No usar asterisco. CORS controla el acceso del navegador; no sustituye autenticacion ni permisos.

## 5. Verificar antes de presentar

Usar datos ficticios. Registrar vendedor, iniciar sesion, crear cliente y producto, registrar pedido y comprobar resumen. Recargar /login y una ruta interna; probar desde el telefono. Verificar que las solicitudes usan la API HTTPS publicada y que reiniciar la API conserva los datos en Atlas. Esta lista requiere ejecucion manual; no se ha completado todavia.

Render Free suspende la API tras inactividad; abrirla antes de la demostracion. No guardar archivos subidos en el disco temporal del backend.

## Desarrollo habitual

- Backend: conservar .env local (ver backend/.env.example), usar npm run dev desde backend.
- Frontend: npm start desde frontend utiliza localhost:3000/api.
- Trabajar en ramas y probar antes de integrar a main. Si Render tiene despliegue automatico, cada cambio en main se publica: revisar antes de subir.
- Mantener bases y secretos distintos por ambiente. Cambiar la configuracion no migra datos automaticamente.

Documentacion oficial consultada: https://render.com/docs/your-first-deploy y https://render.com/docs/redirects-rewrites.

## Configuración adicional de semana 4

En el backend de Render configurar:

- `APP_URL=https://mio-web.onrender.com` (origen utilizado en enlaces de recuperación).
- `SMTP_HOST`, `SMTP_PORT` (587 STARTTLS o 465 TLS), `SMTP_USER`, `SMTP_PASSWORD` y `MAIL_FROM` con un proveedor de correo autorizado. No guardar estos valores en GitHub.
- `TRUST_PROXY_HOPS=1` para un único proxy de confianza; confirmar la topología de Render antes de ajustarlo. En local se conserva 0. Evitar `true` indiscriminado porque el limitador depende de la IP.

La nueva versión añade `sesiones` y `recuperaciones` en MongoDB, con índices TTL. Confirmar que el usuario de base tiene permisos para crear sus índices. La comprobación de expiración se hace también en las consultas, aunque el limpiador TTL aún no haya borrado el registro. No necesita migrar usuarios; los tokens anteriores se rechazan y hay que iniciar sesión nuevamente.

Después del despliegue seguir el recorrido de `docs/permisos.md`, incluyendo correo recibido, enlace vencido/repetido, cuenta por rol, ID ajeno y reutilización del token tras logout. No incluir contraseñas ni enlaces de recuperación en capturas o bitácoras públicas.

## Reservas: límite del incremento 2C

Actualización 2D: la carga y revisión ya están implementadas, pero la activación sigue restringida a pruebas hasta configurar y validar el almacenamiento real. Ver [comprobantes privados](COMPROBANTES_STORAGE.md), incluido Node >=22, bucket, variables exclusivas del backend y pruebas pendientes. El comando de vencimiento también limpia cargas fallidas. No se configuró ni desplegó ningún servicio externo en esta entrega.

Las confirmaciones y el barrido de vencimientos siguen restringidos a `NODE_ENV=test` y una base `mio_pruebas_*`. La confirmación requiere además flag de servidor, vendedor permitido y replica set/Atlas. No cambiar esas restricciones para usar pagos reales: falta implementar comprobantes.

Render Free puede suspender un servicio tras 15 minutos sin tráfico y reactivarlo con la siguiente petición ([documentación oficial](https://render.com/docs/free)). Por eso MIO procesa vencimientos relevantes antes de leer disponibilidad: no usa intervalos de memoria ni temporizadores de Angular. Si falla esa reconciliación, la consulta responde error en lugar de afirmar disponibilidad.

Para procesar reservas vencidas **sin visitas**, preparar un ejecutor externo que conecte directamente a la misma base aislada y ejecute `npm run reservas:expirar` desde `backend`. Un [Cron Job de Render](https://render.com/docs/cronjobs) puede ejecutar el comando periódicamente; no se ha creado ni programado uno en esta entrega. Usar variables privadas del entorno de prueba, registrar fallos y reintentar; el comando es idempotente y termina con código distinto de cero si no completa el barrido. No exponer una URL pública de mantenimiento ni guardar secretos en el repositorio.

Sin ese ejecutor, el vencimiento queda materializado al llegar la siguiente consulta o intento de reserva, no necesariamente en el segundo exacto del plazo. La fecha se conserva en MongoDB y no depende de que el proceso web siga vivo. Las transacciones necesitan replica set o clúster fragmentado, no MongoDB standalone ([documentación de MongoDB](https://www.mongodb.com/docs/manual/data-modeling/enforce-consistency/transactions/)). No se alteró la configuración de MongoDB ni de Render de la aplicación durante este incremento.

## Correo transaccional Brevo (preparación, sin despliegue)

Backend: EMAIL_PROVIDER=brevo, BREVO_API_KEY privada, MAIL_FROM verificado en
Brevo y APP_URL del frontend. SMTP sigue disponible con EMAIL_PROVIDER=smtp
(o ausente) y las variables SMTP existentes. No hay fallback automático entre
proveedores. Brevo usa HTTPS/443, deadline de 20 segundos y errores sanitizados;
no reintenta resultados ambiguos. La bandeja DEV sigue siendo simulada.

**Validación manual satisfactoria (03/12/2026):** el responsable confirmó la
recepción de ambos mensajes enviados solo con textContent y enlaces directos a
127.0.0.1, sin intermediarios sendibt2. Los tokens sintéticos se rechazaron como
se esperaba. No se envían htmlContent ni templateId a Brevo; SMTP conserva su HTML.
Cada destinatario de to recibe contactPixelTrackingConsent: false, con el
consentimiento por contacto activado en Brevo. La entrega y los enlaces de ambas
plantillas quedaron validados en esa cuenta con datos sintéticos; aún no se ha
realizado un recorrido de autenticación en producción.

### Variables definitivas de correo para Render (solo backend)

- EMAIL_PROVIDER=brevo
- BREVO_API_KEY: clave privada de correo transaccional, solo en Environment.
- MAIL_FROM: dirección simple del remitente verificado en Brevo.
- APP_URL=https://mio-web.onrender.com (o el origen HTTPS final, sin ruta).
- BREVO_CLICK_TRACKING_DISABLED=true: confirmación de la validación anterior;
  no cambia la cuenta Brevo ni desactiva tracking por sí misma.
- NODE_ENV=production
- RECOVERY_TOKEN_TTL_MINUTES=30
- EMAIL_VERIFICATION_TTL_HOURS=24
- EMAIL_VERIFICATION_LEGACY_MODE=off

SMTP_HOST/PORT/USER/PASSWORD no son necesarios para brevo. Se mantienen como
alternativa al seleccionar EMAIL_PROVIDER=smtp; nunca hay fallback automático.
Conservar MONGO_URI/JWT_SECRET productivos y las demás variables existentes.
ACCOUNT_ROLE_SWITCHING_ENABLED y flags experimentales permanecen apagados.
No configurar MAIL_TEST_TO ni copiar el archivo privado de prueba a Render.
El default seguro de BREVO_CLICK_TRACKING_DISABLED sigue siendo false: la clave
y el proveedor por sí solos no habilitan los envíos. No se modificó Render.

### Prueba real exclusivamente sintética

1. Usar un remitente verificado y un buzón propio. Crear manualmente
   .local/brevo-test.env (ignorado por Git), exclusivamente con:

   NODE_ENV=test
   EMAIL_PROVIDER=brevo
   BREVO_API_KEY=CLAVE_PRIVADA
   MAIL_FROM=REMITENTE_VERIFICADO
   MAIL_TEST_TO=BUZON_PROPIO
   APP_URL=http://127.0.0.1:4207
   BREVO_CLICK_TRACKING_DISABLED=false

   No copiar .env de producción ni añadir MONGO_URI/JWT_SECRET. El CLI rechaza
   esas variables, NODE_ENV distinto de test, URLs no locales y la guarda en true.
2. Desde la raíz del checkout ejecutar:
   node --env-file=.local/brevo-test.env backend/src/scripts/probarCorreoBrevo.js --send-synthetic
3. Solo este proceso permite temporalmente los dos envíos con tokens aleatorios
   generados internamente y nunca persistidos. No acepta tokens por argumentos,
   no carga dotenv, servidor, autenticación ni modelos MongoDB y restaura la
   guarda en finally, también si falla. No modifica archivos ni el entorno padre.
4. Comprobar recepción/spam y el destino real del enlace de ambas plantillas
   (URL y parte MIME de texto en el mensaje original, no solo el texto visible).
   Debe seguir siendo http://127.0.0.1:4207/verificar-correo#token=... o
   /recuperar#token=..., sin envoltorio de seguimiento ni token en query.
   No publicar mensajes, enlaces, credenciales ni capturas con tokens.
5. Si Brevo reescribe algún enlace, conservar el bloqueo. Una aceptación HTTP 201
   no demuestra entrega ni ausencia de seguimiento. No reenviar automáticamente
   tras un timeout; comprobar primero el buzón y los registros privados de Brevo.

Prueba sintética completada y confirmada por el responsable. No repetir para este cierre; conservar el procedimiento para verificaciones futuras. El asistente no envió correos ni modificó producción o bases de datos.

## Habilitación comercial controlada (publicación autorizada con flag apagado)

Actualiza las restricciones exclusivamente DEV descritas arriba.
COMMERCE_ENABLED=false por defecto. Su habilitación requiere NODE_ENV=production,
sin MIO_DEV_PROFILE, replica set/Atlas y todos los experimentos en false/off.
No activar BUYER_CART_ENABLED: el carrito convencional tiene permiso independiente.
DEV conserva sus guardas.

Solo nuevas solicitudes reciben commercialVersion=local-v1 (inmutable, sin default)
y esPrueba=false. Compradores locales y origen convencional, sin emisor externo/LIVE.
Carrito intersecta marca y propiedad. Históricos no se adoptan, confirman ni vencen
al activar el permiso. Cancelación/rechazo nuevos conservan historial.
Confirmación no ejecuta pagos; aprobación reutiliza la venta existente.

El permiso cubre comprobantes, cancelación, vencimiento y mantenimiento; limpieza
cruza cargas fallidas con reservas marcadas y procesa lotes reintentables.
Apagarlo detiene procesamiento sin deshacer reservas/liberar stock: revisar reservas
abiertas antes de desactivarlo. No hay migraciones ni corte por fecha.

Antes de activar: respaldo, índices/históricos/transacciones sobre copia;
validar Supabase privado real con imágenes ficticias (permisos, URLs y fallos);
smoke del recorrido y decidir ejecutor periódico de reservas:expirar. El barrido
acepta el mismo permiso; fuera de él conserva DEV aislado. Sin ejecutor, vencimientos
se reconcilian con tráfico; limpieza requiere barrido. No se creó cron ni servicios.

Validación dirigida: 11 escenarios nuevos, cinco suites Mongo DEV y HTTP/política.
Mongo desechable verificado/storage simulado. Wrapper MIO_RESERVAS_SUITE=comercio
(consumidores y casos nuevos) o comercio-solo, con MIO_RESERVAS_MONGOD local.

### Revisión del cambio comercial: decisiones y defectos separados

Las solicitudes creadas en production con COMMERCE_ENABLED=false NO reciben
commercialVersion. Activar el flag no las marca ni las adopta: siguen consultables,
cancelables por su comprador y rechazables por su vendedor en las rutas previas.
Confirmación, carrito y carga de comprobante rechazan esas solicitudes. Cancelar
o rechazar y recrear con el flag activo permite salir. Decisión aprobada (03/12/2026):
mantener cancelación/recreación. No realizar migraciones ni reclasificaciones
automáticas de históricos.

Históricos verdaderos sin marca se probaron por separado. Las reservas históricas
ya confirmadas quedan fuera de cancelación/vencimiento comercial; si existen,
requieren inventario y resolución explícita antes de activar, no liberación masiva.
Apagar el flag después de activarlo congela operaciones marcadas y mantenimiento;
reactivarlo permite continuar. No es una reversión de datos ni libera inventario.

Defectos corregidos: la baja/cambio de rol del titular bloqueaba al vendedor con
un comprobante ya recibido; se conserva identidad local/propiedad y autorización
del actor, sin exigir al titular mantener acceso de comprador para liquidar su
reserva. La suite Mongo comercial faltaba en la clasificación/ejecución por defecto
del runner completo; ahora forma parte de dev:test sin omisiones.

Regresión oficial npm run dev:test: backend 279 registros Node, Angular 138 pruebas,
cero fallos/omisiones; build correcto con 11 avisos CSS. Tras el último ajuste del
rol se repitió el conjunto afectado: 14 registros aprobados, cero fallos/omisiones.
Datos Mongo desechables, storage simulado y mantenimiento dos veces:
primera ejecución libera una pieza, segunda libera cero; historial conservado.
Evidencia: integracion/revision-comercio-produccion.json. No se repite regresión
completa tras ese ajuste acotado; se ejecutan nuevamente sus pruebas afectadas.

Sin staging autorizado identificado: quedan pendientes Atlas/topología objetivo,
Supabase privado real, aislamiento entre usuarios, URLs firmadas vencidas y fallos
del almacenamiento real. Publicación con flag false no habilita comercio; su
activación exige cerrar esas validaciones y el pendiente de cierre ordenado siguiente.

### Pendiente obligatorio antes de activar: cierre ordenado de compromisos

El comportamiento actual al deshabilitar COMMERCE_ENABLED congela también las
reservas marcadas, comprobantes y mantenimiento. Se publica apagado; ese
comportamiento NO queda aprobado como solución operativa definitiva.

Antes de activar, definir e implementar cómo detener nuevas operaciones sin dejar
indefinidamente bloqueados los compromisos existentes. Separar la admisión de
nuevas operaciones de la resolución segura de reservas ya comprometidas:
revisión de comprobantes, cancelaciones admitidas, vencimientos y limpieza deben
tener una salida controlada, manteniendo propiedad, estados, transacciones e
idempotencia. Especificar y probar las transiciones permitidas al deshabilitar y
reactivar, con reservas confirmadas y comprobantes en revisión, sin duplicar
pedidos ni liberar inventario protegido. No habilitar experimentos ni adoptar
históricos para resolverlo. Este cierre ordenado queda pendiente, no implementado
en esta publicación, y bloquea COMMERCE_ENABLED=true.
