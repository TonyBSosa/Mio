# Estado compacto de MIO — TK-01 observación LIVE

## Base funcional conservada (05/12/2026)

Trabajo autorizado desde origin/codex/tk-01, base 54b8617 desplegada en Render.
El responsable confirmó login comprador/vendedor, autenticación TikTok, catálogo
y solicitudes de reserva desde vitrina. Se conservan ADM-01, captura manual,
servicios comerciales y configuración de destinos existente. No se trasladaron
cambios del checkout principal ni de otros worktrees. Main/develop intactos.

## Captura real implementada

Se reutilizan TikTokLiveProvider, Tokio @tokioapp/connector 0.2.2 MIT, cabina y
transporte Socket.IO. Sin nuevas dependencias, base, entorno, puerto o servicio.
Render monta en su HTTP existente únicamente snapshot/conectar/desconectar,
con sesión, rol vendedor, propiedad del LIVE y asignación servidor ID vendedor →
handle autorizado. DEV conserva loopback y su modo experimental previo.

TIKTOK_LIVE_OBSERVATION_ENABLED=false por defecto; requiere autorización de acceso,
lista exacta y vencimiento máximo de ocho horas. LIVE_CAPTURE_MODE=off,
LIVE_PURCHASE_DETECTION_ENABLED=false y BUYER_LINKING_MODE=off. Sin cambios de
política comercial ni identidades. OAuth Sandbox no concede permiso Webcast.
Una captura activa por proceso API; pestañas comparten proveedor. Reconexión solo
explícita, hasta tres intentos/contexto. Comentarios con username/texto/hora y
estadísticas de likes, seguidores, eventos de regalo y espectadores. Deduplicación
por sala/msgId, memoria acotada (100 comentarios/5.000 IDs), sin persistencia.
No se invocan detección, reservas, desafíos ni escrituras comerciales al observar.
Pausa/finalización MIO, revocación, vencimiento y cierre manual detienen captura.

## Acceso y operación

Licencia/avisos Tokio existentes conservados. No se incorpora la versión actual
AGPL modificada de TikTok-Live-Connector. Euler firma el connect; clave opcional
solo servidor. Se prioriza Community gratuito, sujeto a cuotas/acceso efectivo;
un rechazo de pago/acceso no autoriza contratar ni eludir límites. Condiciones,
fuentes actuales, variables Render, procedimiento y diagnóstico:
[docs/TK-LIVE-OBSERVACION.md](docs/TK-LIVE-OBSERVACION.md).
La nueva guía prevalece para esta observación sobre instrucciones históricas de
publicación; no cambiar Mongo/Storage/OAuth/comercio ya validados.

## Validación y publicación

Pruebas dirigidas: backend 25 y Angular 16, cero fallos/omisiones en validación
final local; build producción aprobado con 12 advertencias de tamaño existentes.
Incluyen configuración, transporte HTTP/Socket, acceso/propiedad, conexión
concurrente, duplicados, desconexión/revocación y ausencia de efectos comerciales;
perfil Render/OAuth y consumidores Angular. Sin regresión completa, smoke DEV,
Mongo real ni captura externa, por alcance explícito del responsable.
CI TK-01 ejecuta esta selección y build; otras ramas conservan regresión completa.
Publicar origin/codex/tk-01 únicamente tras CI aprobada del mismo SHA candidato;
resultado verificable en Actions y cierre del chat. No se despliega ni se cambian
variables Render desde esta tarea. Prueba real pendiente del responsable.

Graphify sin índice en el checkout; referencias verificadas con rg/código y tipos
instalados, sin indexar datos privados. Dependencias locales reutilizadas sin
instalar/actualizar. Métricas reales de tokens/cache/archivos/tiempo: N/D.
