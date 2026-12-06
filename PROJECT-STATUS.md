# Estado compacto de MIO — TK-01 captura y reservas LIVE

## Base y alcance (06/12/2026)

Base origin/codex/tk-01 85a9a18. El responsable confirmó satisfactoriamente la captura
real de comentarios desde Render y autorizó integrarla con reservas existentes,
pruebas dirigidas y publicación en esa misma rama. Se reutilizó el worktree LIVE;
main/develop, checkout principal con cambios ajenos y otros worktrees intactos.
Sin entornos, servicios, simuladores, dependencias ni configuración privada nuevos.

## Integración

TIKTOK_LIVE_RESERVATIONS_ENABLED apagado por defecto habilita únicamente reservas LIVE
en render-sandbox/mio_staging con captura autorizada. Resto de flags experimentales
apagados y políticas beta anteriores conservados. Habilitado en Render por autorización posterior.
La cabina reutiliza catálogo, código solo, aceptación manual/automática y sockets.
Backend sigue resolviendo vendedor/identidad desde sesión y revalida con guardas
transaccionales frente a logout, suspensión, cambios de credenciales o revocación.
Sin recepción de handle, emisor o eventos enviados desde el navegador.

Detección -> solicitud de origen -> confirmación e inventario comparten transacción.
Deduplicación persistente por evento/sujeto y reserva condicional de la pieza impiden
replay y sobreventa. Rollback conserva el comentario visible y permite reintentar el
mismo evento. La cabina muestra reservas y actualiza disponibilidad. Preguntas y
negaciones no reservan; ambiguos permanecen observados. Captura Tokio 0.2.2, límites,
consentimiento, aislamiento de salas y restricciones de acceso conservados.

Reservas sin cuenta conservan el sujeto Webcast y marca live-beta-v1/esPrueba=true;
no crean cuentas ni infieren propiedad de username. Recuperación reutiliza OAuth y
desafío de 3 minutos, sala actual, sesión/credenciales vigentes, identidad y consumo
único transaccional. Funciona sin username OAuth y permite recuperar el mismo sujeto
histórico en un LIVE posterior. Reutilización estable previa conserva sus guardas.
Carrito de lectura propio habilitado; compra, pagos, comprobantes, cobro tradicional,
multirrol e inyección/simulación conservan políticas previas. No exposición de API
DEV ni revisión remota por username. Vencimiento comercial reutiliza el servicio
existente; vencer reclamación no libera stock. Apagar flag conserva documentos y stock.

## Validación y pendientes

37 pruebas dirigidas backend/OAuth/configuración/identidad, 46 Mongo transaccional
local y 24 Angular aprobadas, cero fallos/omisiones. CI de 9a8c1e7 aprobada:
pruebas dirigidas y build producción (Actions 47648813116).
Mongo cubre rollback, replay/reconexión, última pieza, manual/automática, compradores
con mismo username, OAuth básico, logout, expiración de desafío, recuperación posterior,
vencimiento comercial y captura con flag apagado. Sin pruebas contra Render/Atlas ni
proveedores reales; el responsable debe validar el flujo integrado tras desplegar.
Sin regresión general/dev:smoke por alcance explícito de pruebas dirigidas y ausencia
de perfil DEV en este worktree; no se creó otro. Build Windows falló primero por DNS
Google Fonts y después por salida nativa 0xC0000005; el build Linux de CI sí aprobó.

Guía: docs/TK-LIVE-OBSERVACION.md. Única variable nueva Render:
TIKTOK_LIVE_RESERVATIONS_ENABLED=true. En cabina elegir catálogo, detección/código solo
y aceptación automática para el recorrido esperado. Sin cambios de variables existentes.
Graphify: extracción AST local, 336 archivos, consulta acotada y código verificado;
índice ignorado. Métricas reales de tokens/cache/llamadas/archivos/tiempo: N/D.

## Corrección de publicación web (06/12/2026)

Render API ya desplegada en ffed422 y flag de reservas true; mio-web seguía en
f81bb8d con cabina de solo observación. Se publica la cabina integrada en el servicio
web existente (59a12a4, CI aprobada), conservando únicamente frontend/public/verificacion.txt de esa
revisión aprobada, idéntico al archivo público servido. Sin fusionar ramas, modificar
credenciales/variables ni activar experimentos. Despliegue web 2fff7e5 verificado:
CI 47652862579 aprobada, 12 pruebas Angular dirigidas y título/consentimiento
correctos en la sesión del vendedor. Pieza P-6D388028B82D seleccionada,
código solo y aceptación automática guardados. El proveedor indicó transmisión
cerrada. Se corrigen título/consentimiento residuales para reflejar reservas activas;
no se repiten compras ni comentarios por cuenta del comprador.

## Corrección de reservas sin nombre público (06/12/2026)

Captura real comprobada en Venta de domingo, pieza habilitada y aceptación automática.
El comentario nuevo produjo incidencia: el actor mínimo del transporte no incluye
nombre y el perfil público vacío dejaba Solicitud.tiendaNombre obligatorio sin valor.
Solicitud de origen ahora consulta el nombre persistido del vendedor al validar
su cuenta, conservando preferencia por nombre público y transacción existente.
Regresión Mongo: 46 aprobadas, cero fallos/omisiones; cubre perfil vacío con actor
mínimo, preferencia pública, deduplicación y última pieza. Sin variables nuevas.
Pendiente desplegar API y comprobar reserva con comentario nuevo; no reproducir
eventos anteriores ni finalizar el LIVE del vendedor. Métricas de consumo: N/D.
