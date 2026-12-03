# Publicar MIO: desarrollo local y produccion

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
