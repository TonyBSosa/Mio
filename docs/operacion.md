# Operación de MIO — módulo 9

Fecha de cierre: 13 de diciembre de 2026, America/Tegucigalpa (UTC−06:00).

## Versiones y alcance

El responsable confirmó frontend y backend en Render desde develop, versión de aplicación
9045e40, con GitHub Actions aprobado. Los respaldos automáticos se implementaron en
d4a9b72; M9-08C integra esa implementación y esta documentación. La etiqueta semana-9
identifica el commit final del repositorio, no prueba por sí sola un nuevo despliegue Render.
No se cambiaron reglas comerciales, arquitectura, proveedores ni flags experimentales.

La evidencia se distingue en: pruebas locales sintéticas, comprobaciones públicas de solo
lectura y pruebas reales comunicadas por el responsable. Una configuración no acredita
una alerta recibida; una copia íntegra no acredita una restauración del entorno real.

## Accesos de entrega

- [Inicio](https://mio-web.onrender.com/).
- [Login](https://mio-web.onrender.com/login).
- [Dashboard](https://mio-web.onrender.com/dashboard).
- [Salud](https://mio-api-ahq2.onrender.com/api/salud).

En M9-08C las cuatro URLs respondieron HTTP 200; salud devolvió JSON {"ok":true},
con Cache-Control: no-store, max-age=0. Dashboard entrega el shell Angular: el 200 no
acredita una sesión autorizada ni sustituye la protección de la API.

## Experiencia de usuario, accesibilidad y PWA

M9-01 reutilizó componentes y estilos: etiquetas y errores asociados a campos,
foco en el primer error, estados de carga, acciones deshabilitadas durante envíos,
nombres accesibles y mensajes de estado. Se revisaron teclado y distribución móvil;
la revisión integrada local cubrió 360 y 1440 px. No se acredita certificación WCAG
completa ni conformidad universal de contraste de cada contenido dinámico.

La PWA tiene manifest, iconos, instalación, detección de conectividad y actualización
voluntaria para no perder operaciones abiertas. El responsable confirmó instalación
en Android físico, standalone, pantalla sin conexión y recuperación de Internet.
No se registró el día exacto del ensayo físico; la confirmación se recibió para este cierre.
Sin conexión no se prometen nuevas operaciones comerciales ni sincronización de pedidos.
El service worker no define dataGroups: no almacena respuestas API privadas ni salud.

SEO básico: metadatos y Open Graph, robots.txt, rutas privadas no indexables y recursos
públicos. Esto no acredita posicionamiento, indexación de buscadores ni tarjetas
verificadas en cada red social. En el cierre manifest, ngsw.json y robots.txt respondieron
200. La configuración declarada en render.yaml debe contrastarse con Render: el servidor
público entregó nosniff y HSTS, pero no X-Frame-Options ni Content-Security-Policy;
ngsw.json e index usaron max-age=0, s-maxage=300 y el manifest binary/octet-stream.
Queda aplicar/verificar esas diferencias desde Render; no se modificaron en este cierre.

## Registros, errores, salud y alertas

Backend: operationalMiddleware añade correlación, código HTTP y duración;
operationalLog aplica una lista cerrada de campos y clasifica eventos. Se omiten cuerpos,
tokens, contraseñas, cookies, enlaces privados y mensajes completos del proveedor.
processDiagnostics y observadores Mongo identifican fallos de proceso/conexión.
Errores esperados de validación/autorización no se consideran incidentes críticos.
No se registra cada comentario LIVE. Consultar Render → servicio backend → Logs.

GET /api/salud es público y ligero: reutiliza la conexión Mongo, hace ping con límite
aproximado de un segundo, comparte solo la comprobación en curso y nunca su resultado.
Devuelve HTTP 200 con {"ok":true}, o 503 con {"ok":false}; no consulta Brevo ni TikTok.
La desconexión y el timeout se probaron localmente con simulación; no se interrumpió
MongoDB Atlas. Render Health Check y notificaciones de fallos están configurados según
el responsable. No existe confirmación de una alerta real recibida por una caída controlada;
no se provocó una caída para obtenerla. El health check no sustituye monitoreo externo
independiente ni acredita por sí solo notificaciones de indisponibilidad integral.

Angular: AppErrorHandler e interceptor de conectividad clasifican y muestran errores
sanitizados localmente. No hay evidencia de Sentry u otro colector remoto configurado;
no confundir la consola del navegador con monitoreo remoto de errores de usuarios.

## Operación cotidiana

1. Revisar salud y Render Logs; correlacionar por requestId sin copiar datos privados.
2. Ante una operación fallida, consultar su estado antes de repetirla; no reintentar
   indiscriminadamente pedidos, reservas, cobros o correos de resultado desconocido.
3. Verificar el mismo origen HTTPS/API, CORS y sesión del rol correcto. No ampliar permisos.
4. Mantener los flags experimentales existentes sin activaciones implícitas. La notificación
   comercial real requiere habilitación explícita del flag correspondiente; el correo recibido
   prueba el ensayo comunicado, no permite inferir el valor actual de cada variable Render.
5. Para publicar, mantener comandos frontend npm ci && npm run build:deploy, raíz frontend,
   salida dist/mio/browser y PUBLIC_API_URL HTTPS terminada en /api; backend raíz backend,
   build npm ci, inicio npm start y Node 24. No cambiar secretos desde instrucciones públicas.

## Respaldos automáticos reales

La tarea MIO-Respaldo-Diario está habilitada a las 20:00 de Honduras, con
StartWhenAvailable, recuperación al iniciar sesión, dos reintentos separados 15 minutos
y exclusión de concurrencia. Usa Windows PowerShell, Node/herramientas portables y una
copia estable del ejecutor en %LOCALAPPDATA%\MIO\Backups\runtime. Sus dependencias
reutilizan node_modules ya instalado: debe conservarse esa instalación o reparar la tarea.
No se requiere otro servicio, API Google ni contratar almacenamiento.

Lee exclusivamente mio_staging de Atlas y todos los objetos del bucket privado
comprobantes de Supabase, con paginación y recorrido de carpetas. Genera mongodump
comprimido y cifra localmente con AES-256-GCM por bloques antes de copiar a
G:\Mi unidad\MIO-Backups\mio_staging. Manifest, inventario y referencias también se cifran.
Compara inventarios antes/después y verifica autenticación, tamaños y SHA-256 localmente
y tras copiar. Si cambian los datos durante la captura, falla sin rotar copias anteriores.
La clave de 32 bytes está fuera de Drive, en %LOCALAPPDATA%\MIO\Backups\keys\backup.key;
credenciales y archivos temporales tienen acceso local restringido y nunca se publican.
Guardar otra copia de la clave en un medio offline separado; sin ella no hay recuperación.

El primer respaldo real, 13/12/2026 a las 09:48 de Honduras, terminó con código 0:
23 colecciones y un archivo privado, aproximadamente 16,9 segundos. Sus tres archivos
cifrados se observaron en Google Drive web. LOCAL_VERIFIED acredita integridad local y
de la copia montada; CLOUD_CONFIRMED/REMOTE_PRESENCE documenta la comprobación web manual.
No hay consulta automática a la API Google ni confirmación remota diaria programática.

### Retención y revisión

Se conserva una copia por cada uno de los siete días más recientes con respaldo válido,
no una ventana que borre todo tras siete días sin ejecutar. Se elimina la copia previa del
mismo día solo después de obtener otra íntegra. La rotación ocurre después de verificar
el nuevo paquete local y su copia en la carpeta sincronizada; Drive propaga las eliminaciones.
Solo elimina paquetes propios con nombre/manifest válidos y la misma clave; no borra
MongoDB, objetos Supabase, archivos sueltos ni carpetas ajenas. Si falla generación o
integridad, se conservan las copias anteriores. No equivale a esperar una confirmación
remota Google antes de rotar: esa sincronización depende del cliente de escritorio.

Prueba controlada del 13/12: subcarpeta aislada en la unidad Drive, ocho copias anteriores
más una nueva dieron siete; dos antiguas fueron eliminadas. Fallos de generación y
verificación conservaron las ocho anteriores byte por byte. Archivo y carpeta ajenos
permanecieron intactos y se retiraron solo los artefactos sintéticos de la prueba.

Consultar %LOCALAPPDATA%\MIO\Backups\runs.jsonl y scheduler.log, sin publicarlos.
Desde PowerShell: Get-ScheduledTaskInfo -TaskName 'MIO-Respaldo-Diario'. Resultado 0
acredita ejecución local correcta; revisar también el estado de Drive y la presencia web.
Se requiere sesión Windows abierta, Drive iniciado, unidad montada, espacio y conectividad.
Mantener autorizada en Atlas la IP vigente: una autorización temporal caduca y una IP
dinámica puede cambiar. No ampliar la lista de acceso a todo Internet para evitarlo.
La copia solo incluye el bucket configurado; no acredita respaldo de archivos en otros
servicios, discos, buckets ni ajustes completos de las plataformas externas.

## Recuperación y restauración

Restauración REAL de DATOS SINTÉTICOS M9-05: 11/12/2026, 19:57:26–19:57:32 de Honduras
(12/12 01:57 UTC), PASSED: 33 documentos, 21 colecciones, 62 índices y tres archivos.
Se compararon BSON, tipos, hashes, relaciones, importes e índices; se rechazó destino no vacío.
Un ensayo posterior del 11/12, 22:28, pasó con 23 colecciones y 70 índices, 33 documentos
y tres archivos. Fue un proceso real mongodump/mongorestore sobre Mongo local aislado,
con herramientas oficiales 100.20.1, no una restauración de datos de clientes ni de Atlas.

Los scripts scripts/dev/backup.cjs y backup-drill.cjs mantienen guardas para bases sintéticas.
No aceptan mio_staging/producción ni deben alterarse para restaurar datos reales.
La rutina automática real usa formato cifrado 2 por bloques; el ensayo sintético anterior
no acredita restauración de ese nuevo formato ni recuperación integral de Atlas/Supabase.
No hay un comando de restauración real integrado en esta rutina; ese ensayo sigue pendiente.

Procedimiento ante incidente: detener escrituras afectadas con autorización; conservar
el estado actual; obtener copia cifrada y clave por canales separados; verificar manifest,
autenticación y hashes; descifrar en un directorio privado aislado usando el formato correcto;
restaurar Mongo con herramientas oficiales en un destino nuevo y archivos en almacenamiento
privado aislado; verificar conteos, índices, relaciones, referencias y operaciones. Solo después,
con aprobación y conciliación, decidir reemplazo o recuperación. Nunca restaurar una base
antigua sobre pedidos nuevos ni ejecutar el inicializador de base vacía sobre datos existentes.

Rollback de aplicación: Render → Deploys → versión estable → Rollback, usando los SHA
realmente desplegados de frontend/backend. Conservar artefactos, configuración y recursos
compatibles de clientes PWA antiguos. Volver código atrás no revierte datos, esquemas,
objetos privados ni todos los ajustes del servicio.

## Métrica Lean Canvas, embudo, reportes y correo

El [Lean Canvas provisional](vision.md) incluye porcentaje de pedidos completos. La
métrica implementada es 100 × pedidos pagados Y entregados / pedidos vigentes no cancelados;
con denominador cero se muestra 0. Los estados son los actuales. El embudo acumulativo
comparte población, vendedor, origen y periodo: pedidos vigentes → pagados → pagados y
entregados; no representa visitas ni mezcla solicitudes con pedidos. El periodo se aplica
a creación del pedido, con fechas Honduras, no a fechas históricas de pago/entrega.
La definición operativa debe mantenerse explícita en la defensa del Canvas provisional.

Resumen distingue ventas registradas, cobrado y pendiente; venta registrada no equivale
a efectivo recibido. API de indicadores y exportación exige vendedor/propiedad, filtros
válidos y exclusión de cancelados; incluye pedidos directos sin reserva. CSV usa cursor,
escapa celdas y neutraliza fórmulas; no debe publicar datos de compradores.
La implementación y pruebas locales cubren filtros, denominadores y CSV; no se dispone
de un valor comercial de éxito con clientes activos ni de una prueba CSV productiva final confirmada.

La aceptación de reserva registra una notificación durable en la misma transacción y el
worker envía después del commit. Hay unicidad por reserva, revalidación del destinatario,
reintentos acotados y estado desconocido ante resultado ambiguo. Brevo aceptado no equivale
a correo recibido. El responsable sí confirmó recepción real de reserva aceptada en Gmail
e integración Brevo; es evidencia de ese recorrido. COMMERCIAL_RESERVATION_EMAIL_ENABLED
es el control específico; no habilita por sí solo otros flujos comerciales. No publicar
claves, destinatarios, vínculos con tokens ni contenido de mensajes.

## Seis flujos y nivel alcanzado

| Flujo | Evidencia local | Evidencia real/desplegada |
| --- | --- | --- |
| Registro, login y rol | Validación, consentimiento, doble envío, aislamiento y reconciliación TikTok; pruebas y CI | URLs públicas disponibles; no se repitió login ni acceso privado con credenciales en M9-08C |
| Catálogo y gestión de artículos | Paginación, búsqueda, stock, teclado y móvil; regresión integrada | Código desplegado confirmado; sin nueva transacción de edición productiva en este cierre |
| Cabina LIVE | Sockets, identidad, reservas controladas, idempotencia y compatibilidad TK-01 | Captura real histórica comunicada en TK-01; no se activó ni repitió captura externa en este cierre |
| Vitrina y reserva | Reserva, permisos, estados y stock en pruebas sintéticas | Correo de aceptación real confirma parte del recorrido; no acredita todos sus casos límite |
| Comprobante, pedido y entrega | Privacidad, autorización, conservación de relaciones y prevención de doble venta | Sin ensayo integral productivo nuevo de comprobante/pago/entrega confirmado |
| Resumen, embudo y CSV | Cálculos acumulativos, filtros, exportación y autorización comprobados localmente | Código desplegado; verificación manual académica del CSV real pendiente si se exige evidencia productiva |

## Código principal

| Tema | Archivos y funciones |
| --- | --- |
| UX/accesibilidad | frontend/src/app/pages/login, register, productos, live-activo; ToastHost |
| Rendimiento | app.routes.ts; catalogo-publico.ts; cabina-eventos.ts; índice compuesto de pedidos |
| PWA/SEO | ngsw-config.json; pwa.service.ts/PwaService; seo.service.ts; public/manifest.webmanifest, robots.txt; render.yaml |
| Operación | operationalMiddleware, operationalLog.write, processDiagnostics; healthService.createHealthHandler; AppErrorHandler |
| Respaldos | scripts/backup/real.cjs: run, encrypt, verify, retain, removePackage; configure.cjs; install-task.ps1; run-scheduled.ps1 |
| Restauración sintética | scripts/dev/backup.cjs: backup, verify, restore; backup-drill.cjs: run |
| Negocio | metricasPolicy.construirResumen; resumenService.obtenerIndicadores; reportePolicy; Resumen.etapasEmbudo |
| Notificación | notificacionReservaService.registrar/crearProcesador/start; reservaAceptadaMensaje; brevoService; modelo notificacionReserva |

Para métricas antes/después, historia, condiciones y limitaciones, consultar la
[bitácora semana 9](bitacora/semana-9.md). Los datos privados de diagnóstico no forman parte del release.
