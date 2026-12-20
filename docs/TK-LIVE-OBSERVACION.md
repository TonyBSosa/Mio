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

## Conectar el LIVE propio

El vendedor inicia sesión mediante TikTok en su cuenta MIO existente, activa su
evento LIVE y entra en la cabina. Marca **Autorizo a MIO a observar los eventos de
mi propio LIVE de TikTok, sin reservas automáticas** y pulsa **Conectar LIVE de TikTok**.
La petición solo admite el consentimiento: nunca ID de vendedor, identidad o handle.

El backend obtiene el ID MIO de la sesión autenticada y vuelve a comprobar cuenta
activa, rol activo vendedor, restricciones beta, sesión vigente, credentialVersion,
identidad TikTok verificada de esa cuenta y aplicación, revisión y ausencia de
revocación. El username procede exclusivamente de esa identidad. No hay lista
manual de vendedores ni vencimiento de ocho horas de la captura.

Si la identidad aún no tiene username, el mismo botón abre el flujo OAuth existente
con permiso adicional user.info.profile. El login normal conserva user.info.basic.
TikTok debe tener habilitado el permiso adicional en la aplicación/Sandbox y el
vendedor debe concederlo. El dato no puede obtenerse del display name.
Fuente: [User Info oficial](https://developers.tiktok.com/doc/tiktok-api-v2-get-user-info).

El callback solo prepara. Complete exige las dos pruebas independientes, misma
cuenta/sesión MIO y exactamente el mismo open_id/namespace de la identidad ya
vinculada. Revalida dentro de transacción y registra auditoría. Actualiza solo el
username verificado y su historial; no crea cuentas ni cambia vínculos, roles o
titularidad. Otro sujeto TikTok o un permiso denegado impiden la conexión.
No se persisten access tokens ni se envían al conector/Euler. Tras completar,
el mismo botón continúa la conexión. No repetir esta autorización mientras la
identidad conservada ya tenga un username válido; una revocación invalida el acceso.

## Configuración general en Render

Conservar servicios API mio-api-ahq2 y web mio-web, rama codex/tk-01, sus destinos
Mongo/Storage y las variables comerciales/OAuth ya validadas. Mantener una instancia
y un proceso API; desplegar el mismo SHA en backend/frontend. No crear servicios.
Solo se necesitan estos permisos generales en Environment del backend:

```dotenv
TIKTOK_LIVE_OBSERVATION_ENABLED=true
TIKTOK_LIVE_ACCESS_CONFIRMED=true
LIVE_CAPTURE_MODE=off
LIVE_PURCHASE_DETECTION_ENABLED=false
BUYER_LINKING_MODE=off
```

Retirar TIKTOK_LIVE_AUTHORIZED_SELLERS y TIKTOK_LIVE_OBSERVATION_UNTIL: el código
ya no las utiliza. MIO_BETA_PROFILE=render-sandbox y NODE_ENV=production permanecen.
El responsable mantiene la confirmación general de acceso permitido al conector.
Opcional: EULER_API_KEY de Community gratuito, solo en backend; omitirla si se
prueba con cuota anónima, nunca dejarla vacía ni usar el Client Secret de TikTok.
No se contrata plan/trial ni se modifica configuración Render desde esta tarea.

En TikTok Developers habilitar user.info.profile para obtener el username desde
TikTok. No añadir scopes al login normal ni cambiar callback: se reutiliza
https://mio-api-ahq2.onrender.com/auth/tiktok/callback. La habilitación Sandbox de
OAuth sigue siendo general y conserva sus guardas y vigencia previas; no se
renueva una autorización individual LIVE en Render. La sesión MIO conserva su
vencimiento normal: logout, expiración, revocación de identidad o cuenta suspendida
cierran la captura en el control periódico, incluso sin pestañas abiertas.

## Prueba real

1. Iniciar un LIVE público desde la cuenta TikTok vinculada y un evento activo en
   MIO. Iniciar sesión con ese vendedor, marcar consentimiento y pulsar el botón.
2. Si se abre TikTok, conceder user.info.profile con la misma cuenta. Una cuenta
   diferente debe rechazarse sin sustituir el vínculo ni abrir captura.
3. Comprobar conectado, username, comentarios escapados y hora de recepción desde
   otra cuenta. Escribir Mío CODIGO: no debe crear solicitudes/reservas ni alterar stock.
4. Dar likes/seguir cuando estén disponibles. Regalos se cuentan como eventos,
   no valor monetario o cantidad final de racha. No comprar regalos para probar.
5. Abrir otra pestaña: comparte proveedor. Un msgId repetido no se duplica dentro
   de la ventana de memoria. Otro evento conectado se rechaza mientras exista uno activo.
6. Pulsar Desconectar canal: cesan eventos y conserva historial en memoria. Pausar
   o finalizar MIO, cerrar sesión y revocar identidad también deben detener captura.
7. Probar comprador, sesión local sin login TikTok, cuenta suspendida y LIVE ajeno:
   sin acceso. Repetir login normal/OAuth básico, catálogo y reserva desde vitrina.

Cerrar solo la pestaña no desconecta TikTok; usar Desconectar canal al terminar.
Para apagar globalmente: TIKTOK_LIVE_OBSERVATION_ENABLED=false y aplicar reinicio
al servicio existente. Detener captura antes de un despliegue.

## Diagnóstico y límites

- Falta de username: habilitar/conceder user.info.profile; no escribir un username
  manualmente ni usar nombre visible. Si cambia el handle en TikTok, debe renovarse
  el dato oficial; no usar la coincidencia del nombre para acreditar sujetos Webcast.
- OFFLINE: iniciar LIVE. ROOM_NOT_FOUND: verificar cuenta y acceso público.
  RATE_LIMITED: esperar cuota. PREMIUM_REQUIRED/403 de Euler: detener prueba gratuita,
  sin contratar ni eludir límites. SIGN_FAILED/TIMEOUT: revisar acceso/disponibilidad
  sin copiar secretos al chat/logs. Denegar perfil no afecta al login básico existente.
- Hasta tres intentos por contexto; sin reconexión automática ni backlog.
- Últimos 100 comentarios y 5.000 IDs únicos; sin persistencia/replay. Reinicio pierde
  historial y deduplicación. Eventos sin msgId fiable se descartan.
- Máximo 20 eventos/s y 20 pendientes; exceso incrementa incidencias. No garantiza
  captura íntegra ni coordinación entre procesos, réplicas o despliegues solapados.
- Estadísticas solo de lo recibido. Sin reservas por chat, vinculación de compradores,
  desafíos, cookies TikTok ni lectura de transmisiones privadas/restringidas.

## Validación

Pruebas dirigidas: observación/configuración, resolución de identidad y sesión,
perfil OAuth con sujeto exacto, transporte HTTP/Socket, proveedor, cabina y perfil
Render. Angular: cabina-eventos, live-activo y tiktok-login.service. CI ejecuta esa
selección y build en TK-01; otras ramas conservan regresión completa. Sin regresión
completa, Mongo real ni captura externa en esta tarea. Los dobles de prueba no
acreditan concesión real del scope ni acceso efectivo a Euler/TikTok.

## Integración de reservas reales autorizada (06/12/2026)

Esta sección sustituye los límites anteriores de solo observación cuando se habilita
`TIKTOK_LIVE_RESERVATIONS_ENABLED=true`. Es la única variable nueva de Render;
conservar el resto de la configuración de captura ya validada. Ausente/false mantiene
observación. La guarda exige beta render-sandbox, producción, mio_staging conectada,
observación/acceso confirmados y todos los experimentos apagados. El arranque beta
existente sigue comprobando host, transacciones e índices en lectura.

En la cabina existente seleccionar las piezas, activar detección y «código solo», y
seleccionar aceptación automática para apartar al recibir el código. El modo manual
se conserva: produce solicitudes pendientes que el vendedor acepta/rechaza. No se
cambian políticas ni reservas anteriores. No se permite cambiar proveedor, handle,
canales ni política de vitrina desde esta habilitación. La conexión conserva el
consentimiento y la identidad/sesión del vendedor validados por el servidor.

`normalizeTikTok` -> `cabinaService.comment` -> `solicitudOrigenService.crear` ->
`solicitudApartadoService.confirmarReserva` reutiliza detección conservadora,
deduplicación persistente por evento/sujeto y bloqueo transaccional de la pieza.
Se registran observación, solicitud, reserva e inventario juntos. Fallar revierte el
conjunto; el comentario permanece visible y ese evento puede reintentarse sin duplicar.
La cabina recibe el snapshot privado existente y actualiza disponibilidad. Las
preguntas/negaciones no reservan; ambiguos quedan registrados sin reserva automática.
No se habilita su conversión manual ni cobro tradicional desde este perfil beta.

Las reservas nuevas se marcan `commercialVersion=live-beta-v1, esPrueba=true`, con
emisor Webcast estable, sin inventar User ni asignar comprador por username. Las
políticas comerciales convencionales y los pagos no se amplían. El carrito permite
leer únicamente reservas propias mediante asociaciones verificadas y la marca beta;
confirmar compra/cancelar/cobrar/comprobantes conservan sus guardas previas.

Para recuperar: iniciar sesión TikTok en MIO y usar la verificación existente en
«Mis compras» de la tienda. El desafío de 3 minutos se publica desde la misma cuenta
en el chat; el servidor comprueba sujeto estable, vendedor, LIVE/sala actual, generación,
identidad, sesión, credenciales, revocación y consumo único dentro de transacción.
Funciona con OAuth básico sin username. Tras cerrar el LIVE, un desafío observado en
el siguiente LIVE del mismo vendedor puede acreditar el mismo sujeto del historial.
Sin captura activa ni prueba independiente, no se entrega titularidad. Una asociación
estable verificada anterior puede reutilizarse; coincidencias por nombre no autorizan.
No hay rutas remotas de simulación, inyección ni revisión asistida de username.

El plazo de reclamación no libera stock. El vencimiento comercial usa el servicio
existente y libera únicamente la referencia exacta sin pedido/comprobante. Como antes,
se materializa mediante consultas; no se creó scheduler. Apagar el flag detiene nuevas
reservas/recuperación beta; conserva documentos y bloqueos, sin cancelación masiva.

Pruebas: selección Mongo `MIO_RESERVAS_SUITE=live-reservations` mediante wrapper
`reservas-aisladas.test.js`; cubre captura normalizada, rollback, replay/reconexión,
última pieza, modos manual/automático, OAuth básico, identidad/sesión/replay, recuperación
en LIVE posterior y vencimiento. Las pruebas usan exclusivamente el runner Mongo local
existente y dobles de conexión/OAuth, sin acceder a proveedores ni datos reales.

## Estabilización TK-02 preparada, sin publicar (20/12/2026)

La candidata local conserva clasificación LIVE con comercio habilitado, añade
etiqueta neutral sin atribuir titularidad y trazas sanitizadas por etapa. Detector
sin cambios. No modifica datos históricos ni acredita prueba LIVE real.
Resultados y límite del diagnóstico remoto: [TK-02.md](TK-02.md).
Ensayo futuro: [TK-02-LIVE-PROTOCOLO.md](TK-02-LIVE-PROTOCOLO.md).
