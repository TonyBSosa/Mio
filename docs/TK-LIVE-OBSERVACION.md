# TikTok LIVE real: observación en los servicios existentes

## Alcance y acceso revisados (05/12/2026)

Base: `origin/codex/tk-01` en `54b8617`, versión que el responsable confirmó
funcionando en Render (login comprador/vendedor, OAuth TikTok, catálogo y reservas
desde vitrina). Se reutilizan el adaptador `TikTokLiveProvider`, `createCabinaService`,
Socket.IO y la cabina Angular. No hay otro servicio, base, puerto ni simulador.

La dependencia instalada permanece exactamente `@tokioapp/connector@0.2.2`, MIT,
con licencia/avisos conservados en `backend/licenses`. Su documentación declara
implementación independiente; usa como referencia versiones MIT anteriores.
No se instala ni copia `tiktok-live-connector`: su licencia actual es AGPL modificada,
con excepción de integración y restricciones específicas para SaaS alojado en sus
secciones 18–19. No asumir equivalencia con la licencia MIT histórica.
Fuentes: [Tokio](https://github.com/tokio-app/connector),
[licencia actual TikTok-Live-Connector](https://github.com/zerodytrash/TikTok-Live-Connector/blob/ts-rewrite/LICENSE).

Tokio necesita un connect firmado por Euler Stream y luego recibe el WebSocket de
TikTok. Sin clave usa límites anónimos compartidos; una clave se entrega únicamente
al `EulerSigner`, en cabecera, sin cookies ni tokens OAuth de MIO. Cada intento de
conexión consume acceso de firma. Se deshabilitan backlog y reconexión automática.
Fuente: [firma en Tokio](https://github.com/tokio-app/connector#signing).

Para la prueba, priorizar Community, anunciado a $0 con 1.500 solicitudes/día,
100 salas/día y 25 WebSockets; estos son límites generales del plan, no una garantía
de firma disponible desde Render. Euler documenta aumento gratuito con clave y
respuesta 429 al agotar límites. También vende acceso adicional de firma: no se
contrata ni activa ningún plan/trial de pago aquí. Ante 402/403 detener y consultar
al proveedor; no eludir restricciones ni rotar cuentas/IP.
Fuentes: [precios](https://www.eulerstream.com/pricing),
[límites](https://www.eulerstream.com/docs/api/rate-limits).

Los términos permiten incorporar resultados en la funcionalidad de un producto
bajo condiciones; prohíben acceso arbitrario/reventa de API y actividades no
autorizadas. Exigen una cuenta por organización y protección de credenciales.
El operador debe revisar y aceptar las condiciones vigentes y obtener autorización
del vendedor antes de marcar `TIKTOK_LIVE_ACCESS_CONFIRMED=true`.
Fuente: [términos Euler, §§1 y 7](https://www.eulerstream.com/terms).

Solo se prueba un LIVE público accesible normalmente. Login Kit Sandbox y su
scope `user.info.basic` no conceden permiso Webcast. No se usan cookies de sesión,
CAPTCHAs, LIVE privado/restringido ni mecanismos alternativos de acceso.

## Configuración en Render

Reutilizar API `mio-api-ahq2` y web `mio-web`, rama `codex/tk-01`.
Conservar todas las variables actuales que ya funcionan, incluidos Mongo/Storage,
comercio y OAuth. Esta función no requiere renovarlos ni cambiar sus destinos.
Una sola instancia y un proceso Node de API: el control de conexiones es en memoria.
La actualización se publica después de CI; el despliegue/configuración queda a cargo
del responsable. Si Auto-Deploy está activo, el push a la rama configurada puede
desplegar; verificarlo antes de operar. Desplegar el mismo SHA en API y frontend.

Agregar solo en **Environment del backend**, nunca en Angular ni Git:

```dotenv
TIKTOK_LIVE_OBSERVATION_ENABLED=true
TIKTOK_LIVE_ACCESS_CONFIRMED=true
TIKTOK_LIVE_AUTHORIZED_SELLERS={"ID_INTERNO_MIO_VENDEDOR":"username_tiktok_sin_arroba"}
TIKTOK_LIVE_OBSERVATION_UNTIL=TIMESTAMP_UNIX_MILISEGUNDOS
LIVE_CAPTURE_MODE=off
LIVE_PURCHASE_DETECTION_ENABLED=false
BUYER_LINKING_MODE=off
```

`ID_INTERNO_MIO_VENDEDOR` debe ser el `_id` real de 24 caracteres hexadecimales de
la cuenta vendedor existente, visible al administrador en la respuesta de Usuarios
de su sesión autorizada. El operador comprueba por un medio independiente que ese
vendedor autorizó observar esa cuenta TikTok; username/OAuth por sí solos no prueban
esa autorización. No crear otra cuenta para resolver la configuración.
Se permiten hasta 20 asignaciones sin repetir handles, pero una sola captura activa
en todo el proceso. La cuenta y el proveedor no pueden modificarse desde el navegador.

Calcular el vencimiento justo antes de configurar, por ejemplo en PowerShell:

```powershell
[DateTimeOffset]::UtcNow.AddHours(8).ToUnixTimeMilliseconds()
```

Opcional y preferible frente a cuotas anónimas: crear una clave en la cuenta
**Community gratuita** de Euler y guardarla como `EULER_API_KEY` solo en Render.
Omitir la variable si se prueba sin clave; no dejarla vacía. No se solicita tarjeta
ni suscripción. La clave no es el Client Secret de TikTok.

`MIO_BETA_PROFILE=render-sandbox` y `NODE_ENV=production` siguen requeridos.
Los flags experimentales anteriores permanecen apagados. La observación tiene su
propio flag: no habilitar `LIVE_CAPTURE_MODE=tiktok` ni detección de compras.

## Prueba real

1. Iniciar el LIVE público desde la cuenta TikTok aprobada y verificar que se ve
   normalmente desde otro dispositivo. Iniciar sesión en MIO con el vendedor
   autorizado; activar su evento LIVE existente en MIO y entrar en la cabina.
2. Verificar el handle mostrado y pulsar **Conectar TikTok**. Debe pasar de
   desconectado/conectando a conectado. Abrir otra pestaña del mismo vendedor no
   debe abrir otra captura. Intentar conectar otro evento activo debe rechazarse.
3. Escribir desde otra cuenta mensajes distintos, incluido `Mío CODIGO`, y comprobar
   username, texto y hora de recepción. Los comentarios se escapan como texto.
   Comprobar que no se crean solicitudes/reservas ni se altera stock por comentarlos.
4. Dar likes y, si están disponibles, seguir al vendedor; revisar contadores. Regalos
   se cuentan como eventos recibidos, no valor monetario ni cantidad final de una
   racha. No es necesario comprar/enviar regalos para aprobar la prueba sin costo.
5. Pulsar **Desconectar canal**: cesa la captura y conserva el historial en memoria.
   Reconectar explícitamente; un msgId repetido dentro de la ventana de deduplicación
   no debe aparecer dos veces. Al pausar/finalizar el evento MIO también se desconecta.
6. Probar comprador/vendedor fuera de la lista y un LIVE ajeno: deben quedar sin
   acceso al feed. Repetir login/OAuth, alta de producto y solicitud por vitrina para
   confirmar los recorridos previamente validados.

Cerrar la pestaña no desconecta TikTok: permite volver a abrir la cabina sin otra
conexión. Pulsar desconectar al terminar. Permiso vencido, cuenta suspendida o rol
retirado detienen captura en el control periódico (cada dos segundos más latencia
de DB), incluso sin navegadores. Al acabar, poner
`TIKTOK_LIVE_OBSERVATION_ENABLED=false` y aplicar el reinicio del servicio existente.

## Diagnóstico y límites de esta etapa

- `OFFLINE`: iniciar primero el LIVE. `ROOM_NOT_FOUND`: verificar handle/acceso público.
- `RATE_LIMITED`: esperar cuota disponible; no insistir. `PREMIUM_REQUIRED`: el acceso
  solicitado no está incluido; detener la prueba gratuita. `SIGN_FAILED`: comprobar
  acceso/clave con Euler, sin copiar secretos a chat/logs. `TIMEOUT`/`CONNECTION_FAILED`:
  comprobar disponibilidad de TikTok/Euler desde Render.
- Hasta tres intentos por contexto en memoria. Otra sala requiere otro evento MIO;
  no reciclar un contexto para emitir intentos ilimitados. No hay reconexión automática.
- Últimos 100 comentarios y 5.000 IDs únicos por contexto; sin persistencia ni replay.
  Reinicio/despliegue pierde historial y deduplicación. Eventos sin msgId fiable se
  descartan; las estadísticas reflejan solo lo recibido, no el total histórico del LIVE.
- Máximo 20 eventos/s y 20 pendientes; excesos incrementan incidencias. No es una
  captura íntegra garantizada. Cambios del protocolo o cuotas pueden impedir acceso.
- No coordina réplicas/procesos ni despliegues solapados. Detener la captura antes
  de desplegar; no escalar horizontalmente para esta prueba.

## Verificación de código

Pruebas dirigidas de backend: observación/configuración, proveedor, transporte,
cabina y perfil Render/OAuth. Angular: `cabina-eventos.spec.ts` y `live-activo.spec.ts`.
CI TK-01 ejecuta esa selección y build; las demás ramas conservan su regresión completa.
No se ejecuta regresión completa, Mongo real ni conexión externa en estas pruebas.
Los dobles de prueba solo verifican contratos; no acreditan acceso real a Euler/TikTok.
