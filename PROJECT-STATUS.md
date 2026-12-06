# Estado compacto de MIO — TK-01 LIVE con identidad vinculada

Propiedad académica publicada en mio-web: f81bb8d, verificacion.txt HTTP 200 y token exacto comprobados. API pedidos sin sesión: 401. Backend/configuración intactos. Evidencia: docs/evidencias/validacion-web-semana-8.md.

## Integración autorizada a main (05/12/2026)

TK-01 remoto 85a9a18 más evidencia de semana 8. Bitácora de main conservada;
export intacto, 15 esquemas cotejados. npm run dev:test aprobado: Node por grupos
129/89/132/28; Angular 199; cero fallos/omisiones. Build aprobado con 12 avisos
de presupuesto. Informe: docs/integracion/tests-main-tk01.json. Corrección exclusiva
de aislamiento de prueba beta; guardas y funcionalidad productiva conservadas.
CI general aprobada para 7e751ec; cierre documental pendiente del check propio.
Sin smoke HTTP, para preservar DEV activo. Usuario confirma rama desplegada;
SHA Render no acreditado aquí. Sin despliegue ni cambios de configuración. Consumo N/D.

## Base y alcance (05/12/2026)

Base origin/codex/tk-01 affd795: observación LIVE publicada con CI aprobada.
Login comprador/vendedor, TikTok, catálogo y reservas desde vitrina previamente
validados por el responsable en Render. Se conservan captura manual, ADM-01,
servicios comerciales, destinos y configuración privada. Main/develop y cambios
ajenos del checkout principal intactos. Worktree existente reutilizado; sin agentes,
nuevas dependencias, entornos, puertos, bases ni servicios Render.

## Conectar el LIVE propio

El vendedor marca consentimiento y pulsa Conectar LIVE de TikTok. Backend obtiene
ID MIO y sesión del middleware, valida cuenta/capacidad/rol activo, restricciones
beta, credentialVersion, vencimiento y la identidad TikTok verificada perteneciente
a esa misma cuenta y aplicación, con revisión vigente y sin revocación.
El username procede de la identidad; ningún ID o handle se acepta del navegador.
Se retiraron lista manual de vendedores y vencimiento individual LIVE en Render.

Si falta username porque el login actual usa user.info.basic, el mismo botón
solicita user.info.profile con el OAuth existente. El login básico permanece
intacto. Callback prepara; complete consume dos pruebas, exige misma sesión,
cuenta, identidad, namespace/open_id y revalida dentro de transacción con guardas.
Actualiza username/historial y auditoría; no crea cuentas, sustituye vínculos,
reasigna roles ni persiste access tokens. La aplicación TikTok debe tener permitido
user.info.profile; la prueba real y su concesión siguen pendientes del responsable.

TIKTOK_LIVE_OBSERVATION_ENABLED apagado por defecto y
TIKTOK_LIVE_ACCESS_CONFIRMED general conservados. LIVE_CAPTURE_MODE=off,
LIVE_PURCHASE_DETECTION_ENABLED=false y BUYER_LINKING_MODE=off. La sesión MIO
mantiene su vencimiento; la habilitación Sandbox OAuth conserva sus guardas
generales anteriores. No hay renovación individual LIVE de ocho horas.

## Captura conservada

Tokio @tokioapp/connector 0.2.2 MIT, cabina y Socket.IO existentes. Solo lectura,
conexión y cierre autenticados en el HTTP Render existente; loopback DEV intacto.
Una captura activa por proceso, pestañas comparten proveedor, reconexión explícita
limitada, deduplicación sala/msgId y memoria acotada. Comentarios/username/hora y
estadísticas disponibles, sin detección, desafíos ni reservas por chat. Se revalida
sesión/identidad también durante captura; logout, revocación, suspensión, cambio de
identidad, pausa/finalización y desconexión manual detienen proveedor.
Acceso Euler sigue sujeto a condiciones/cuotas; no se contrató plan ni eludió acceso.

## Validación y publicación

35 pruebas dirigidas backend y 25 Angular aprobadas, cero fallos/omisiones.
Build producción aprobado con 12 avisos de tamaño. Incluyen configuración sin
listas/plazos, consentimiento, identidad/sesión/sujeto exactos, guardas de perfil,
OAuth básico conservado, aislamiento HTTP/Socket, deduplicación y consumidores.
Sin regresión completa, Mongo real ni conexión externa, por alcance autorizado.
CI TK-01 ejecuta esa selección y build; publicar el mismo SHA solo después de
aprobar CI. Resultado final verificable en Actions y cierre del chat.
No se modificaron variables Render ni configuración TikTok Developers.

Guía vigente y requisitos de operación:
[docs/TK-LIVE-OBSERVACION.md](docs/TK-LIVE-OBSERVACION.md).
Retirar TIKTOK_LIVE_AUTHORIZED_SELLERS y TIKTOK_LIVE_OBSERVATION_UNTIL.
Siguiente paso: desplegar el SHA publicado en servicios existentes y probar
consentimiento/perfil, conexión propia, comentarios y desconexión reales.
Graphify sin índice: búsquedas acotadas y referencias verificadas en código.
Métricas reales de entrada/salida/cache, llamadas, archivos y localización: N/D.
