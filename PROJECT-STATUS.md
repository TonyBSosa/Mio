# Estado compacto de MIO — candidato beta Render

## Base y consolidación (05/12/2026)

Candidato único en codex/tk-01 sobre develop 54041ac (ADM-01 + Antigravity). Preparación autorizada para integrar localmente en develop; sin push, despliegue ni cambios remotos. Las mejoras comerciales de mio-saneamiento se trasladaron mediante combinación de tres versiones desde su base común 773e971, conservando TK-01 y ADM-01; el origen permanece intacto. Se incluyen deseos/vitrina/stock, búsqueda/formulario de artículos, teléfono/perfil, reservas/comprobantes/pedidos y cabina manual existentes. No hay captura LIVE ni nuevas funcionalidades.

## Beta implementada

Reutiliza servicios Render existentes https://mio-web.onrender.com y https://mio-api-ahq2.onrender.com. MIO_BETA_PROFILE=render-sandbox valida antes de conectar el host Atlas aprobado y exclusivamente mio_prod_v2. No borra/migra la base anterior. Inicializador existente conservado, ahora acredita 21 modelos por deseos. El arranque comprueba transacciones e índices en lectura antes de escuchar; autoCreate/autoIndex desactivados para este perfil. Brevo reutilizado y bucket privado nuevo comprobantes-v2 pendiente de creación manual en el proyecto Supabase existente.

COMMERCE_ENABLED=false obligatorio en beta, multirrol, reservas experimentales y captura LIVE apagados. Código comercial conservado para pruebas controladas; no habilitado públicamente. Compradores exclusivamente TikTok no reciben permisos adicionales de compra. Vendedor/comprador separados; no fusión ni transferencia de sujetos/reservas.

TK-01 reutiliza adaptador/identidad/sesiones y monta OAuth en el puerto HTTP existente, sin ngrok ni gateway extra. Callback exacto https://mio-api-ahq2.onrender.com/auth/tiktok/callback. Sandbox/Target Users confirmados, user.info.basic, activación explícita de hasta ocho horas; vencimiento apaga OAuth y conserva ADM/login local. Callback prepara y complete consume dos pruebas, consentimiento y state/cookie seguros. Vínculo local exige comprador verificado, contraseña y consentimiento. ADM-01 conserva permisos, auditoría y restricciones.

## Validación

Pruebas dirigidas aprobadas: configuración/proxy/OAuth/guardas y consumidores combinados; TK-01 9, ADM 16, inicializador/configuración/arranque 23; suites Mongo de inventario/deseos 20, búsqueda 3 y comercio 15 más sus wrappers. 106 Angular en 15 archivos. Build:deploy con URL pública aprobado: 12 avisos de tamaño (uno inicial, 11 CSS), sin errores. Se corrigieron las expectativas del inicializador de 20 a 21 modelos y se acreditó rechazo de arranque ante índice ausente en Mongo sintético. Sin regresión completa ni instalación/actualización de dependencias. Graphify sin índice; búsquedas acotadas, sin indexar datos privados. Consumo real: N/D.

## Pendientes y publicación

CI de origin/develop 54041ac aprobada; CI del nuevo candidato pendiente de autorización de publicación. No afirmar CI del candidato sin subir su SHA. Main, servicios Render, Atlas anterior, Brevo y Supabase sin modificaciones en esta tarea. No OAuth real ni lectura de secretos.

Procedimiento operativo y variables definitivas: docs/PUBLICACION.md. Auto-Deploy debe desactivarse en ambos servicios antes de push o guardar variables; estas acciones pueden desplegar. Después de configurar credenciales y autorizar publicación: inicializar solo mio_prod_v2 vacía, bucket privado, Sandbox/Target Users, bootstrap admin, CI y despliegue manual del mismo candidato. Prioridad manual: registro/logout/reingreso TikTok con mismo ID; vínculo local seguro con segundo Target User. Compras externas se resolverán después. Otras pruebas manuales ADM/correos e integración de comprobantes siguen pendientes; seguridad/mantenimiento bloquean habilitación comercial pública. No iniciar otro incremento.
